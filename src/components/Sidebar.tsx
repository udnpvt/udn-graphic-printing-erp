import React from "react";
import { 
  LayoutDashboard, 
  PlusCircle, 
  Users, 
  Settings, 
  TrendingUp, 
  Package, 
  Printer, 
  FileText, 
  History, 
  Globe, 
  PiggyBank,
  Calculator as CalculatorIcon,
  LogOut 
} from "lucide-react";
import { AppLanguage, CompanyProfile } from "../types";
import { translations } from "../translations";

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  companyProfile: CompanyProfile;
  onLogout: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({
  currentTab,
  setCurrentTab,
  language,
  setLanguage,
  companyProfile,
  onLogout,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const t = translations[language];

  const menuItems = [
    { id: "dashboard", label: t.dashboard, icon: LayoutDashboard },
    { id: "calculator", label: "Calculator", icon: CalculatorIcon },
    { id: "smartPrint", label: language === "si" ? "Smart Print Workspace" : "Smart Print Workspace", icon: FileText },
    { id: "jobEntry", label: t.jobEntry, icon: PlusCircle },
    { id: "customers", label: t.customers, icon: Users },
    { id: "services", label: t.services, icon: Printer },
    { id: "rawMaterials", label: language === "si" ? "තොග කළමනාකරණය" : "Stock Management", icon: Package },
    { id: "finance", label: t.finance, icon: TrendingUp },
    { id: "activityLog", label: t.activityLog, icon: History },
    {
      id: "emergencyReserve",
      label: language === "si" ? "Emergency Reserve" : "Emergency Reserve",
      icon: PiggyBank,
    },
    { id: "settings", label: t.settings, icon: Settings },
  ];

  const selectTab = (tab: string) => {
    setCurrentTab(tab);
    onClose?.();
  };

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(20rem,88vw)] flex-col justify-between overflow-y-auto border-r border-zinc-800/60 bg-zinc-950/95 p-5 backdrop-blur-md transition-transform duration-300 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:w-80 lg:translate-x-0 lg:p-6 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>

      <div>
        {/* Company Header */}
        <div className="flex items-center space-x-3 mb-8 pb-6 border-b border-zinc-800/40">
          {companyProfile.logoUrl ? (
            <img 
              src={companyProfile.logoUrl} 
              alt="Logo" 
              className="w-12 h-12 rounded-lg object-contain bg-zinc-900 border border-zinc-700/50"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-12 h-12 bg-blue-900/60 rounded-lg flex items-center justify-center font-display font-bold text-blue-400 border border-blue-700/50">
              UDN
            </div>
          )}
          <div>
            <h1 className="font-display font-semibold tracking-tight text-white leading-tight text-sm">
              {companyProfile.companyName || "UDN Graphic"}
            </h1>
            <p className="text-xs text-zinc-500 font-sans mt-0.5">
              {t.companyProfile}
            </p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center space-x-3.5 px-4 py-3 rounded-xl transition-all duration-200 text-left ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600/30 to-indigo-600/10 text-blue-400 border-l-4 border-blue-500 font-medium"
                    : "text-zinc-400 hover:bg-zinc-900/50 hover:text-white"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "text-blue-400" : "text-zinc-400"}`} />
                <span className="text-sm">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Language Switch and Logout Footer */}
      <div className="pt-6 border-t border-zinc-800/40 space-y-4">
        {/* Language switch */}
        <div className="flex items-center justify-between bg-zinc-900/60 rounded-xl p-1.5 border border-zinc-800/40">
          <button
            onClick={() => setLanguage("en")}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs transition-all ${
              language === "en"
                ? "bg-blue-600 text-white font-medium shadow-md shadow-blue-900/20"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>EN</span>
          </button>
          <button
            onClick={() => setLanguage("si")}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs transition-all ${
              language === "si"
                ? "bg-blue-600 text-white font-medium shadow-md shadow-blue-900/20"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>සිංහල</span>
          </button>
        </div>

        {/* Logout button */}
        <button
          onClick={onLogout}
          className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-zinc-500 hover:bg-red-950/20 hover:text-red-400 transition-all text-left text-sm"
        >
          <LogOut className="w-5 h-5" />
          <span>{t.logout}</span>
        </button>
      </div>
      </aside>
    </>
  );
}
