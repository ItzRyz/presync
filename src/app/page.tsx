import { redirect } from "next/navigation";

// Halaman utama tidak punya konten sendiri; proxy sudah memaksa login lebih dulu.
export default function Home() {
  redirect("/dashboard");
}
