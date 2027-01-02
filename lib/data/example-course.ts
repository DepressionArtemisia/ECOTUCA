import type { Course } from "@/lib/data/course";
import { learningTracks } from "@/lib/mock-data/ecotuca";

// Usado no modo de prévia (sem banco), para apresentar a interface.
export function exampleCourses(): Course[] {
  return learningTracks.map((track, index) => {
    let blocked = false;
    const lessons = track.lessons.map((lesson, position) => {
      const done = lesson.status === "completed";
      const state = done ? "completed" as const : blocked ? "locked" as const : "open" as const;
      if (!done) blocked = true;
      return { id: lesson.id, title: lesson.title, description: lesson.description, kind: "lesson" as const, duration_minutes: lesson.durationMinutes, is_required: true, status: "published", order_index: position, state };
    });
    const completed = lessons.filter((lesson) => lesson.state === "completed").length;
    return {
      id: track.id, title: track.title, description: track.description, status: "published", sequential: true, certificate_enabled: true, estimated_hours: null,
      order_index: index, completed, total: lessons.length, ready: false,
      modules: [{ id: `${track.id}-1`, title: track.title, description: track.description, order_index: 1, lessons }]
    };
  });
}
