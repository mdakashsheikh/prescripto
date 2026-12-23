import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import info from "@/assets/site/info_icon.svg";
import verified from "@/assets/site/verified_icon.svg";
import { Booking } from "@/components/site/booking";
import { DoctorShowcase } from "@/components/site/doctor-card";
import { formatMoney } from "@/lib/format";
import { getDoctor, getDoctors } from "@/lib/server-api";

type Props = PageProps<"/appointment/[id]">;

const loadDoctor = cache(async (id: string) => {
  const doctor = await getDoctor(id);
  if (!doctor) notFound();
  return doctor;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadDoctor((await params).id)).name };
}

export default async function AppointmentPage({ params }: Props) {
  const doctor = await loadDoctor((await params).id);
  const related = (await getDoctors(doctor.speciality))
    .filter((other) => other.id !== doctor.id)
    .slice(0, 5);

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-4">
        <Image
          className="bg-primary w-full sm:max-w-72 rounded-lg object-cover object-top"
          src={doctor.image}
          width={576}
          height={576}
          alt=""
          priority
        />
        <div className="flex-1 border border-gray-500 rounded-lg p-8 py-7 bg-white mx-2 sm:mx-0">
          <h1 className="flex items-center gap-2 text-2xl font-medium text-gray-900">
            {doctor.name}
            <Image className="w-5" src={verified} alt="Verified" />
          </h1>
          <div className="flex items-center gap-2 text-sm mt-1 text-gray-600">
            <p>
              {doctor.degree} - {doctor.speciality}
            </p>
            <span className="py-0.5 px-2 border text-xs rounded-full">
              {doctor.experience}
            </span>
          </div>
          <p className="flex items-center gap-1 text-sm font-medium text-gray-900 mt-3">
            About <Image src={info} alt="" />
          </p>
          <p className="text-sm text-gray-500 max-w-[750px] mt-1">
            {doctor.about}
          </p>
          <p className="text-gray-500 font-medium mt-4">
            Appointment fee:{" "}
            <span className="text-gray-600">
              {formatMoney(doctor.fees, doctor.currency)}
            </span>
          </p>
        </div>
      </div>

      <section className="sm:ml-72 sm:pl-4 mt-4 font-medium text-gray-700">
        <h2>Booking Slots</h2>
        <Booking doctorId={doctor.id} />
      </section>

      <DoctorShowcase title="Related Doctors" doctors={related} />
    </>
  );
}
