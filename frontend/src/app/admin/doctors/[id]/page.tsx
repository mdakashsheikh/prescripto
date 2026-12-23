import { EditDoctor } from "@/components/panel/edit-doctor";

export default async function EditDoctorPage({
  params,
}: PageProps<"/admin/doctors/[id]">) {
  return <EditDoctor id={(await params).id} />;
}
