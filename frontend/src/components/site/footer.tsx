import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/site/logo.svg";

export function Footer() {
  return (
    <footer className="md:mx-10">
      <div className="flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-14 my-10 mt-40 text-sm">
        <div>
          <Image className="mb-5 w-40" src={logo} alt="Prescripto" />
          <p className="w-full md:w-2/3 text-gray-600 leading-6">
            Prescripto helps you find a trusted doctor and book an appointment
            at a time that suits you.
          </p>
        </div>
        <div>
          <p className="text-xl font-medium mb-5">COMPANY</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/about">About us</Link>
            </li>
            <li>
              <Link href="/contact">Contact us</Link>
            </li>
            <li>
              <Link href="/staff/login">Staff login</Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xl font-medium mb-5">GET IN TOUCH</p>
          <ul className="flex flex-col gap-2 text-gray-600">
            <li>+8801711223344</li>
            <li>example@gmail.com</li>
          </ul>
        </div>
      </div>
      <hr />
      <p className="py-5 text-sm text-center">
        Copyright 2024 @ Prescripto - All Rights Reserved.
      </p>
    </footer>
  );
}
