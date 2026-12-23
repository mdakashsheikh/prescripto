import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoctorBrowser } from "@/components/site/doctor-browser";
import { getDoctors } from "@/lib/server-api";
import { specialities } from "@/lib/specialities";

type Props = PageProps<"/doctors/[speciality]">;

async function readSpeciality({ params }: Props) {
  const name = decodeURIComponent((await params).speciality);
  if (!specialities.some((speciality) => speciality.name === name)) notFound();
  return name;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: await readSpeciality(props) };
}

export default async function SpecialityPage(props: Props) {
  const speciality = await readSpeciality(props);
  return (
    <DoctorBrowser
      doctors={await getDoctors(speciality)}
      speciality={speciality}
    />
  );
}
