export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const CITIES = [
  "ahmedabad", "bengaluru", "bhopal", "chandigarh", "chennai", "delhi",
  "hyderabad", "indore", "jaipur", "kolkata", "lucknow", "mumbai",
  "nagpur", "pune", "surat",
];

export function titleCase(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

export function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "";
}
