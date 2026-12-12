export default function BloodGroupTag({ group, size = "md" }) {
  const abo = group.replace(/[+-]$/, "");
  const rh = group.endsWith("+") ? "RhD positive" : "RhD negative";
  return (
    <span className={`group-tag group-tag-${size}`} aria-label={`Blood group ${group}`}>
      <span className="group-abo">{abo}</span>
      <span className="group-rh">{rh}</span>
    </span>
  );
}
