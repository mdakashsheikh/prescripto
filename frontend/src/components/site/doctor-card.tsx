import Image from "next/image";
import Link from "next/link";
import type { Doctor } from "@/lib/types";

export function DoctorCard({ doctor }: { doctor: Doctor }) {
  return (
    <Link
      href={`/appointment/${doctor.id}`}
      className="border border-blue-200 rounded-xl overflow-hidden hover:-translate-y-2.5 transition-all duration-500"
    >
      <Image
        className="bg-blue-50 w-full aspect-square object-cover object-top"
        src={doctor.image}
        width={400}
        height={400}
        alt=""
      />
      <div className="p-4">
        <div
          className={`flex items-center gap-2 text-sm ${doctor.available ? "text-green-700" : "text-gray-500"}`}
        >
          <span
            className={`w-2 h-2 rounded-full ${doctor.available ? "bg-green-500" : "bg-gray-400"}`}
          />
          {doctor.available ? "Available" : "Not available"}
        </div>
        <p className="text-gray-900 text-lg font-medium">{doctor.name}</p>
        <p className="text-gray-600 text-sm">{doctor.speciality}</p>
      </div>
    </Link>
  );
}

export function DoctorShowcase({
  title,
  doctors,
}: {
  title: string;
  doctors: Doctor[];
}) {
  if (!doctors.length) return null;
  return (
    <section className="flex flex-col items-center gap-4 my-16 text-gray-900 md:mx-10">
      <h2 className="text-3xl font-medium">{title}</h2>
      <p className="sm:w-1/3 text-center text-sm">
        Simply browse through our extensive list of trusted doctors.
      </p>
      <div className="w-full grid grid-cols-auto gap-4 pt-5 gap-y-6 px-3 sm:px-0">
        {doctors.map((doctor) => (
          <DoctorCard key={doctor.id} doctor={doctor} />
        ))}
      </div>
      <Link
        href="/doctors"
        className="bg-blue-50 text-gray-600 px-12 py-3 rounded-full mt-10"
      >
        more
      </Link>
    </section>
  );
}
