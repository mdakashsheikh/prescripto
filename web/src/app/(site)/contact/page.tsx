import type { Metadata } from "next";
import Image from "next/image";
import contactImage from "@/assets/site/contact_image.png";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <>
      <h1 className="text-center text-2xl pt-10 text-gray-500">
        CONTACT <span className="text-gray-700 font-semibold">US</span>
      </h1>
      <div className="my-10 flex flex-col justify-center md:flex-row gap-10 mb-28 text-sm">
        <Image
          className="w-full md:max-w-[360px]"
          src={contactImage}
          sizes="(min-width: 768px) 360px, 90vw"
          alt=""
        />
        <div className="flex flex-col justify-center items-start gap-6 text-gray-500">
          <p className="font-semibold text-lg text-gray-600">OUR OFFICE</p>
          <p>
            House #27, Main Road, Rana Vola, <br /> Turag, Dhaka
          </p>
          <p>
            Tel: 09778854548 <br /> Email: example@gmail.com
          </p>
        </div>
      </div>
    </>
  );
}
