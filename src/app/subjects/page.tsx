"use client";

import MainLayout from "@/components/layout/MainLayout";
import ClassesSubjects from "@/components/academics/ClassesSubjects";

// Classes, sections and subjects share one screen (components/academics/ClassesSubjects.tsx)
export default function SubjectsPage() {
  return (
    <MainLayout>
      <ClassesSubjects initialTab="subjects" />
    </MainLayout>
  );
}
