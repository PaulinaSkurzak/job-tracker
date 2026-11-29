import { cn } from "@/lib/utils";

/** Skills as small chips: green for skills the resume has, orange for missing ones. */
export function SkillChips({ skills, tone }: { skills: string[]; tone: "have" | "missing" }) {
  if (skills.length === 0) return <p className="text-sm text-muted-foreground">None</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <li
          key={skill}
          className={cn(
            "rounded-md px-2 py-0.5 text-sm font-medium",
            tone === "have"
              ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
              : "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
          )}
        >
          {skill}
        </li>
      ))}
    </ul>
  );
}
