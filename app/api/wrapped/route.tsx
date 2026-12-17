import withHandler from "@libs/server/withHandler";
import client from "@libs/server/client";
import getServerSessionCM from "@libs/server/session";
import { NextResponse } from "next/server";
import { countPerio, labelNames, rankEntries, topN, topPercent } from "@libs/server/wrapped";

async function GetHandler(request:Request) {
  const session = await getServerSessionCM();
  const yearParam = new URL(request.url).searchParams.get('year');
  const year = yearParam ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }).slice(0, 4);
  if (!/^\d{4}$/.test(year)) {
    return NextResponse.json({ success: false, message: 'Invalid year' }, { status: 400 });
  }

  const me = await client.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, name: true, type: true, affiliationSchoolId: true }
  });
  if (!me) {
    return NextResponse.json({ success: false, message: '사용자 정보를 찾을 수 없어요' }, { status: 404 });
  }

  const start = new Date(`${year}-01-01T00:00:00+09:00`);
  const end = new Date(`${Number(year) + 1}-01-01T00:00:00+09:00`);
  const createdInYear = { gte: start, lt: end };
  const isStudent = me.type !== 1;

  const activities = await client.activity.findMany({
    where: {
      date: { startsWith: year },
      status: { gte: 1 },
      ...(isStudent
        ? { OR: [{ writerId: me.id }, { relation: { some: { userId: me.id } } }] }
        : { teacherId: me.id })
    },
    select: {
      date: true,
      perio: true,
      writer: { select: { id: true, name: true, grade: true, class: true, number: true } },
      relation: { select: { user: { select: { id: true, name: true, grade: true, class: true, number: true } } } },
      place: { select: { place: true } }
    }
  });

  const placeNames = activities.map((a) => a.place.place);
  const totalPerio = activities.reduce((sum, a) => sum + countPerio(a.perio), 0);

  const people = activities.flatMap((a) =>
    [a.writer, ...a.relation.map((r) => r.user)].filter((u) => u.id !== me.id)
  );

  const topPeople = topN(people.map((u) => u.id), 3).map((p) => ({ user: people.find((u) => u.id === p.key)!, count: p.count }));
  const peopleNames = labelNames(topPeople.map((p) => p.user));

  const [petitionCount, supportCount] = await Promise.all([
    client.petition.count({ where: { writerId: me.id, createdAt: createdInYear } }),
    client.petitionSupport.count({ where: { userId: me.id, createdAt: createdInYear } })
  ]);

  const topPlace = topN(placeNames)[0] ?? null;

  const schoolActivities = me.affiliationSchoolId ? await client.activity.findMany({
    where: {
      date: { startsWith: year },
      status: { gte: 1 },
      writer: { affiliationSchoolId: me.affiliationSchoolId }
    },
    select: { date: true, writerId: true, relation: { select: { userId: true } }, place: { select: { place: true } } }
  }) : [];

  let rank = { activity: null as number | null, place: null as number | null, friends: null as number | null };
  let myFriends = 0;
  if (isStudent && me.affiliationSchoolId) {
    const students = await client.user.findMany({
      where: { affiliationSchoolId: me.affiliationSchoolId, type: 0 },
      select: { id: true }
    });
    const studentIds = new Set(students.map((s) => s.id));
    const activityCount = new Map<number, number>();
    const placeCount = new Map<number, number>();
    const friends = new Map<number, Set<number>>();
    for (const a of schoolActivities) {
      const members = Array.from(new Set([a.writerId, ...a.relation.map((r) => r.userId)])).filter((id) => studentIds.has(id));
      for (const id of members) {
        activityCount.set(id, (activityCount.get(id) ?? 0) + 1);
        if (topPlace && a.place.place === topPlace.key) placeCount.set(id, (placeCount.get(id) ?? 0) + 1);
        const set = friends.get(id) ?? new Set<number>();
        members.forEach((other) => other !== id && set.add(other));
        friends.set(id, set);
      }
    }
    const ids = Array.from(studentIds);
    myFriends = friends.get(me.id)?.size ?? 0;
    rank = {
      activity: topPercent(activityCount.get(me.id) ?? 0, ids.map((id) => activityCount.get(id) ?? 0)),
      place: topPercent(placeCount.get(me.id) ?? 0, Array.from(placeCount.values())),
      friends: topPercent(myFriends, ids.map((id) => friends.get(id)?.size ?? 0))
    };
  }
  const [applyGroups, approveGroups] = me.affiliationSchoolId ? await Promise.all([
    client.activity.groupBy({
      by: ['writerId'],
      where: { date: { startsWith: year }, status: { in: [0, 1] }, writer: { affiliationSchoolId: me.affiliationSchoolId, type: 0 } },
      _count: { _all: true }
    }),
    client.activity.groupBy({
      by: ['teacherId'],
      where: { date: { startsWith: year }, status: 1, teacher: { affiliationSchoolId: me.affiliationSchoolId } },
      _count: { _all: true }
    })
  ]) : [[], []];
  const applyRanked = rankEntries(applyGroups.map((g) => ({ key: g.writerId, count: g._count._all })));
  const approveRanked = rankEntries(approveGroups.map((g) => ({ key: g.teacherId, count: g._count._all })));
  const top10 = (ranked: typeof applyRanked) => ranked.filter((e) => e.rank <= 10).slice(0, 10);
  const boardUsers = await client.user.findMany({
    where: { id: { in: [...top10(applyRanked), ...top10(approveRanked)].map((e) => e.key) } },
    select: { id: true, name: true, grade: true, class: true, number: true }
  });
  const board = (ranked: typeof applyRanked) => {
    const mine = ranked.find((e) => e.key === me.id);
    const top = top10(ranked);
    const names = labelNames(boardUsers.filter((u) => top.some((e) => e.key === u.id)));
    return {
      top: top.map((e) => ({ rank: e.rank, name: names.get(e.key) ?? '', count: e.count, isMe: e.key === me.id })),
      me: mine ? { rank: mine.rank, count: mine.count } : null
    };
  };

  const topPetitions = me.affiliationSchoolId ? await client.petition.findMany({
    where: { schoolId: me.affiliationSchoolId, isPublic: true, createdAt: createdInYear },
    select: { id: true, title: true, status: true, _count: { select: { supports: true } } },
    orderBy: { supports: { _count: 'desc' } },
    take: 3
  }) : [];

  return NextResponse.json({
    success: true,
    year: Number(year),
    me: { name: me.name, type: me.type },
    activity: {
      count: activities.length,
      perio: totalPerio,
      topPlace,
      topPlaces: topN(placeNames, 3),
      topPeople: topPeople.map((p) => ({ key: peopleNames.get(p.user.id)!, name: p.user.name, count: p.count })),
      friendCount: myFriends
    },
    rank,
    petition: { written: petitionCount, supported: supportCount },
    school: {
      count: schoolActivities.length,
      topPlace: topN(schoolActivities.map((a) => a.place.place))[0] ?? null,
      topDate: topN(schoolActivities.map((a) => a.date))[0] ?? null,
      topPetitions: topPetitions.map((p) => ({ id: p.id, title: p.title, status: p.status, supports: p._count.supports })),
      applyBoard: board(applyRanked),
      approveBoard: board(approveRanked)
    }
  }, { status: 200 });
}

export const GET = withHandler({ method: "GET", fn: GetHandler });
