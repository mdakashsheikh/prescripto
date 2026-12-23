import Image from "next/image";
import Link from "next/link";
import appointmentImage from "@/assets/site/appointment_img.png";
import arrow from "@/assets/site/arrow_icon.svg";
import groupProfiles from "@/assets/site/group_profiles.png";
import headerImage from "@/assets/site/header_img.png";
import { DoctorShowcase } from "@/components/site/doctor-card";
import { getDoctors } from "@/lib/server-api";
import { specialities } from "@/lib/specialities";

export default async function Home() {
  const doctors = await getDoctors();
  return (
    <>
      <section className="flex flex-col md:flex-row flex-wrap bg-primary rounded-lg px-6 md:px-10">
        <div className="md:w-1/2 flex flex-col items-start justify-center gap-4 py-10 m-auto md:py-[10vw] md:mb-[-30px]">
          <h1 className="text-3xl md:text-4xl lg:text-5xl text-white font-semibold leading-tight md:leading-tight lg:leading-tight">
            Book Appointment <br /> With Trusted Doctors
          </h1>
          <div className="flex flex-col md:flex-row items-center gap-3 text-white text-sm font-light">
            <Image className="w-28" src={groupProfiles} alt="" />
            <p>
              Simply browse through our extensive list of trusted doctors,{" "}
              <br className="hidden sm:block" />
              schedule your appointment hassle-free
            </p>
          </div>
          <a
            href="#speciality"
            className="flex items-center gap-2 bg-white px-8 py-3 rounded-full text-gray-600 text-sm m-auto md:m-0 hover:scale-105 transition-all duration-300"
          >
            Book appointment <Image className="w-3" src={arrow} alt="" />
          </a>
        </div>
        <div className="md:w-1/2 relative">
          <Image
            className="w-full md:absolute bottom-0 h-auto rounded-lg"
            src={headerImage}
            sizes="(min-width: 768px) 40vw, 90vw"
            alt=""
            priority
          />
        </div>
      </section>

      <section
        id="speciality"
        className="flex flex-col items-center gap-4 py-16 text-gray-800"
      >
        <h2 className="text-3xl font-medium">Find by Speciality</h2>
        <p className="sm:w-1/3 text-center text-sm">
          Simply browse through our extensive list of trusted doctors, schedule
          your appointment hassle-free.
        </p>
        <div className="flex sm:justify-center gap-4 pt-5 w-full overflow-x-auto no-scrollbar">
          {specialities.map(({ name, image }) => (
            <Link
              key={name}
              href={`/doctors/${name}`}
              className="flex flex-col items-center text-xs shrink-0 hover:-translate-y-2.5 transition-all duration-500"
            >
              <Image className="w-16 sm:w-24 mb-2" src={image} alt="" />
              {name}
            </Link>
          ))}
        </div>
      </section>

      <DoctorShowcase
        title="Top Doctors to Book"
        doctors={doctors.slice(0, 10)}
      />

      <section className="flex bg-primary rounded-lg px-6 sm:px-10 md:px-14 lg:px-12 my-20 md:mx-10">
        <div className="flex-1 py-8 sm:py-10 md:py-16 lg:py-24 lg:pl-5">
          <div className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-semibold text-white">
            <p>Book Appointment</p>
            <p className="mt-4">With 100+ Trusted Doctors</p>
          </div>
          <Link
            href="/login"
            className="inline-block bg-white text-sm sm:text-base text-gray-600 px-8 py-3 rounded-full mt-6 hover:scale-105 transition-all"
          >
            Create account
          </Link>
        </div>
        <div className="hidden md:block md:w-1/2 lg:w-[370px] relative">
          <Image
            className="w-full absolute bottom-0 right-0 max-w-md"
            src={appointmentImage}
            sizes="448px"
            alt=""
          />
        </div>
      </section>
    </>
  );
}
