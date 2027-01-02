"use client";

import dynamic from "next/dynamic";

// A prévia sem banco usa a biblioteca de gráficos. O import dentro de um componente do navegador
// mantém esse arquivo fora do painel real, que não precisa dele.
export const AdminPreview = dynamic(() => import("./admin-dashboard").then((module) => module.AdminDashboard));
