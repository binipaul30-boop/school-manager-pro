import PeopleList from "@/components/PeopleList";
export default async function Page(props: { searchParams: Promise<{ q?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  return <PeopleList kind="teacher" sp={searchParams} />;
}
