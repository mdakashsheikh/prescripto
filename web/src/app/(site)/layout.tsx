import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { PatientProvider } from "@/components/site/patient";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <PatientProvider>
      <div className="mx-4 sm:mx-[10%]">
        <Navbar />
        <main>{children}</main>
        <Footer />
      </div>
    </PatientProvider>
  );
}
