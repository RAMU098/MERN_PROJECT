export function score(p, f) {
  const parts = [];
  const terms = (v) =>
    v
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  function criterion(label, weight, ok) {
    parts.push({ label, weight, points: ok ? weight : 0, unknown: ok == null });
  }
  if (+f.budget > 0)
    criterion("Budget", 30, p.price == null ? null : p.price <= +f.budget);
  if (f.locations?.trim())
    criterion(
      "Location",
      25,
      terms(f.locations).some((t) =>
        [p.city, p.locality, p.address].some((v) =>
          v?.toLowerCase().includes(t),
        ),
      ),
    );
  if (f.types?.trim())
    criterion(
      "Type",
      15,
      terms(f.types).includes(p.propertyType?.toLowerCase()),
    );
  if (+f.beds > 0)
    criterion(
      "Bedrooms",
      10,
      p.bedrooms == null ? null : p.bedrooms >= +f.beds,
    );
  if (f.amenities?.trim()) {
    const wants = terms(f.amenities);
    for (const a of wants)
      criterion(
        a,
        10 / wants.length,
        p.amenities?.length
          ? p.amenities.some((v) => v.toLowerCase() === a)
          : null,
      );
  }
  if (f.work?.trim())
    criterion(
      "Workplace area",
      10,
      [p.locality, p.city, p.address, p.nearbyInfrastructure].some((v) =>
        v?.toLowerCase().includes(f.work.trim().toLowerCase()),
      ) || null,
    );
  const total = parts.reduce((s, v) => s + v.weight, 0);
  return {
    parts,
    percent: total
      ? Math.round((100 * parts.reduce((s, v) => s + v.points, 0)) / total)
      : null,
  };
}
