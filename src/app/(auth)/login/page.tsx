import { redirect } from "next/navigation";

export default function LoginAliasPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const params = new URLSearchParams();

  Object.entries(searchParams || {}).forEach(([key, value]) => {
    if (typeof value === "string") {
      params.set(key, value);
      return;
    }

    value?.forEach((entry) => params.append(key, entry));
  });

  redirect(params.size ? `/?${params.toString()}` : "/");
}
