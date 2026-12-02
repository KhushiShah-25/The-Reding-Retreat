"use client";

import Link from "next/link";
import { PenLine } from "lucide-react";
import { useAppData } from "@/context/AppContext";

export default function LandingStartLink() {
  const { isAuth } = useAppData();

  return (
    <Link href={isAuth ? "/blog/new" : "/login"} className="landing-button landing-button-secondary">
      <PenLine size={16} /> Start writing
    </Link>
  );
}
