import { redirect } from "next/navigation";

type AuthPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const params = new URLSearchParams();
  const resolvedSearchParams = await searchParams;

  Object.entries(resolvedSearchParams ?? {}).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, item));
      return;
    }
    if (value !== undefined) {
      params.set(key, value);
    }
  });

  const targetPath =
    params.get("redirect_to") === "checkout" ? "/signup/auth" : "/signin/auth";
  const queryString = params.toString();

  redirect(queryString ? `${targetPath}?${queryString}` : targetPath);
}
