import PersonEdit from "@/components/PersonEdit";
export default async function Page(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  return <PersonEdit kind="teacher" id={params.id} error={searchParams.error} />;
}
