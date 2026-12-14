"use client";

import { use } from "react";
import AdmissionFormPage from "@/components/students/AdmissionFormPage";

export default function StudentAdmissionFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <AdmissionFormPage studentId={id} />;
}
