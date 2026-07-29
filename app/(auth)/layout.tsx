export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center stripi-mesh-bg p-6">
      {children}
    </div>
  );
}
