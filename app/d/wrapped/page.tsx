import Menu from "@components/menu";
import MobileBottomMenu from "@components/menu/mobile";
import Wrapped from "./wrapped";

export async function generateMetadata() {
  return {
    title: '연말정산'
  }
}

export default async function WrappedPage() {
  return (
    <main className="flex w-full min-h-screen relative overflow-hidden">
      <Menu/>
      <div className="w-full absolute left-[320px] drop-shadow-2xl z-10 h-[100vh] bg-white"></div>
      <div className="h-[100vh] bg-white z-10 w-full md:border-l-[1px] border-lightgray-100 p-5 md:p-10 overflow-auto">
        <div className="font-bold text-2xl md:text-3xl text-zinc-800 mb-8">연말정산</div>
        <Wrapped/>
        <MobileBottomMenu/>
      </div>
    </main>
  );
}
