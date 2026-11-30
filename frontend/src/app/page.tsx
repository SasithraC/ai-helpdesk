"use client";

import React, { useEffect } from "react";
import { HelpdeskDashboardTemplate } from "@/components/templates/HelpdeskDashboardTemplate";
import { useHelpdeskStore } from "@/store/helpdeskStore";

export default function HelpdeskPage() {
  const loadData = useHelpdeskStore((s) => s.loadData);

  // Load tickets, documents and the saved login once when the page opens
  useEffect(() => {
    loadData();
  }, [loadData]);

  return <HelpdeskDashboardTemplate />;
}
