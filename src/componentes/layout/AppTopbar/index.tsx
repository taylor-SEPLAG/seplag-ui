import React from "react";
import { Blocks } from "lucide-react";
import {
  AppSwitcherSeplag,
  type AppSystemItemSeplag,
} from "@componentes/layout/AppSwitcher";
import styles from "./AppTopbar.module.css";
import { GlobalSearch } from './GlobalSearch';
import type { IMenuSeplag } from '../Config/menu';

export interface AppTopbarSeplagProps {
  isSidebarVisible: boolean;
  onToggleMenu: (event: React.MouseEvent) => void;
  nomeSistema: string;
  ambienteSistema: string;
  systemas: AppSystemItemSeplag[];
  hideMenuToggle?: boolean;
  searchMenuItems?: IMenuSeplag[];
  extraContent?: React.ReactNode;
  appearanceControl?: React.ReactNode;
  contextControl?: React.ReactNode;
  hideAppSwitcher?: boolean;
}
export const AppTopbarSeplag = (props: AppTopbarSeplagProps) => {
  return (
    <div className={`${styles["layout-topbar"]}${props.hideMenuToggle ? ' layout-topbar-compact' : ''}`}>
      {!props.hideMenuToggle && <button
        type="button"
        className={`${styles["layout-menu-button"]} ${styles["menu-link"]}`}
        onClick={props.onToggleMenu}
        aria-label={props.isSidebarVisible ? "Fechar menu" : "Abrir menu"}
      >
        <div
          className={[
            styles["menu-btn"],
            props.isSidebarVisible ? styles.open : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className={styles["menu-burger"]} />
        </div>
      </button>}
      {props.searchMenuItems && <GlobalSearch items={props.searchMenuItems} />}
      {props.extraContent}
      <div className="layout-topbar-module" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {props.contextControl}
        {props.ambienteSistema === "Protótipo" && (
          <span className={styles["prototype-badge"]}>
            <Blocks size={16} aria-hidden="true" className={styles["prototype-icon"]} />
            Protótipo
          </span>
        )}
        <span
          style={{ fontSize: "18px", fontWeight: 600, marginRight: "10px" }}
        >
          {props.nomeSistema}{props.ambienteSistema !== "Protótipo" && ` - ${props.ambienteSistema}`}
        </span>
        {props.appearanceControl}
        {!props.hideAppSwitcher && <AppSwitcherSeplag
          items={props.systemas}
          currentSystem={props.nomeSistema}
        />}
      </div>
    </div>
  );
};
