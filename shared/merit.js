// Values are validated on the server. Empty inputs must not qualify during preview.
export function qualifies(year, results) {
  return (
    year > 1 &&
    results.length === year - 1 &&
    results.every(
      (r) =>
        Number(r.cgpa) > 9 &&
        Number(r.cgpa) <= 10 &&
        String(r.backlogs ?? "").trim() !== "" &&
        Number(r.backlogs) === 0,
    )
  );
}

export const paise = (value) => Math.round(Number(value) * 100);

export function feeTotal(base, percent) {
  const gross = paise(base);
  // Multiply paise by basis points, then round the concession once.
  const saving = Math.round((gross * paise(percent)) / 10000);
  return { discount: saving / 100, payable: (gross - saving) / 100 };
}
