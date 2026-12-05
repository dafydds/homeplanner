import { useFamily } from '../auth';

export function Avatar({ email, size = 24, title }: { email: string | null; size?: number; title?: string }) {
  const { member } = useFamily();
  const m = member(email);
  const label = m ? m.name : email ? email : 'Unassigned';
  return (
    <span
      className={`avatar c-${m?.colour ?? 'none'}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
      title={title ?? label}
      aria-label={label}
    >
      {m ? m.name.slice(0, 1).toUpperCase() : '?'}
    </span>
  );
}

export function useName() {
  const { member } = useFamily();
  return (email: string | null) => (email ? (member(email)?.name ?? email) : 'Unassigned');
}
