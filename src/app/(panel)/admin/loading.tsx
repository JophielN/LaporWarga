import { Loading, Skeleton } from "@/components/affectui/skeleton";

/** Tampilan sementara saat pindah halaman di panel admin (affectUI Skeleton). Sidebar tetap tampil. */
export default function AdminLoading() {
  return (
    <Loading label="Memuat halaman admin" className="pb-10">
      <div className="glass mb-5 rounded-2xl px-5 py-4">
        <Skeleton width={180} height={22} radius={8} />
        <Skeleton width={300} height={12} className="mt-3" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <Skeleton width="55%" height={10} />
            <Skeleton width="35%" height={26} radius={8} className="mt-3" />
            <Skeleton width="70%" height={8} className="mt-3" />
          </div>
        ))}
      </div>
      <div className="glass rounded-2xl p-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-black/5 py-3 last:border-0">
            <Skeleton width={32} height={32} radius="50%" />
            <div className="flex-1">
              <Skeleton width="40%" height={10} />
              <Skeleton width="25%" height={8} className="mt-2" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}
