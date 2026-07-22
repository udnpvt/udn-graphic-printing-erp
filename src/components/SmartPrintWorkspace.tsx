import React from "react";
import { AppLanguage, Customer, RawMaterial, Service } from "../types";
import SmartPdfPrintCalculator, { SmartPrintDraft } from "./SmartPdfPrintCalculator";

interface SmartPrintWorkspaceProps {
  language: AppLanguage;
  customers: Customer[];
  services: Service[];
  materials: RawMaterial[];
  onSendSmartPrintDraft: (draft: SmartPrintDraft) => void;
}

export default function SmartPrintWorkspace({
  language,
  customers,
  services,
  materials,
  onSendSmartPrintDraft,
}: SmartPrintWorkspaceProps) {
  return (
    <SmartPdfPrintCalculator
      language={language}
      customers={customers}
      services={services}
      materials={materials}
      onSendToJobEntry={onSendSmartPrintDraft}
    />
  );
}
