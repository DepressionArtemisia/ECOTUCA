// Uso: npx tsx scripts/validate-course.ts caminho/curso.json
import { readFileSync } from "node:fs";
import { checkCourse } from "../lib/course-package";

const result = checkCourse(readFileSync(process.argv[2], "utf8"));
if (result.ok) console.log("Pacote válido:", result.summary);
else { console.error(result.problems.join("\n")); process.exitCode = 1; }
