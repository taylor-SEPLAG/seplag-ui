import React, { useContext, useEffect, useState } from "react";
import { SidebarNavigationContext } from '../layout/SidebarNavigationContext';
import { useLocation } from "react-router-dom";

import type { IMenuSeplag } from "../Config/menu";
import { AppSubmenuItemSeplag } from "../AppSubmenuItem/AppSubmenuItem";

interface AppSubmenuSeplagProps {
  onMenuItemClick: (event: { originalEvent: any; item: IMenuSeplag }) => void;
  items: IMenuSeplag[] | null | undefined;
  root?: boolean;
  className?: string;
}
export function AppSubmenuSeplag(props: AppSubmenuSeplagProps) {
  const navigation = useContext(SidebarNavigationContext);
  const [activeMenu, setActiveMenu] = useState<IMenuSeplag | null>(null);
  const [collapsedMenus, setCollapsedMenus] = useState<string[]>([]);
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);
  const location = useLocation();
  const visibleItems = props.items?.filter(
    (item) => item.visibleOnMenu !== false && item.label !== null,
  );

  const isRouteActive = (target?: string, exact = false) => {
    if (!target || target === "#") {
      return false;
    }

    const normalize = (value: string) =>
      value.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
    const escapeRegExp = (value: string) =>
      [
        "\\",
        ".",
        "*",
        "+",
        "?",
        "^",
        "$",
        "{",
        "}",
        "(",
        ")",
        "|",
        "[",
        "]",
      ].reduce((result, char) => {
        const replacement = char === "\\" ? String.raw`\\` : `\\${char}`;
        return result.replaceAll(char, replacement);
      }, value);
    const toRoutePattern = (value: string) => {
      const normalized = normalize(value);
      const pattern = normalized
        .split("/")
        .map((segment) =>
          segment.startsWith(":") ? "[^/]+" : escapeRegExp(segment),
        )
        .join("/");

      return new RegExp(`^${pattern}$`);
    };

    const currentPath = normalize(location.pathname);
    const targetPath = normalize(target);

    return (
      currentPath === targetPath ||
      (!exact && currentPath.startsWith(`${targetPath}/`)) ||
      toRoutePattern(targetPath).test(currentPath)
    );
  };

  const hasActiveRoute = (item: IMenuSeplag): boolean => {
    if (isRouteActive(item.to, item.exact) || item.activeRoutes?.some(target => isRouteActive(target, item.exact))) {
      return true;
    }

    return item.items?.some((child) => hasActiveRoute(child)) ?? false;
  };

  useEffect(() => {
    setCollapsedMenus([]);
  }, [location.pathname]);

  const onMenuItemClick = (
    event: React.MouseEvent<HTMLElement, MouseEvent>,
    item: IMenuSeplag,
  ) => {
    if (item.disabled) {
      event.preventDefault();
      return true;
    }

    const key = item.label ?? "";
    if (navigation.collapsed && item.items?.length) {
      event.preventDefault();
      navigation.expand();
      setActiveMenu(item);
      setExpandedMenus(current => current.includes(key) ? current : [...current, key]);
      setCollapsedMenus(current => current.filter(label => label !== key));
      return;
    }
    if (!item.items?.length) props.onMenuItemClick({originalEvent: event, item});
    const isActive =
      !collapsedMenus.includes(key) &&
      ((navigation.compactNavigation ? expandedMenus.includes(key) : activeMenu?.label === item.label) || hasActiveRoute(item));

    if (isActive) {
      setActiveMenu(null);
      setExpandedMenus(current => current.filter(label => label !== key));
      setCollapsedMenus((current) =>
        current.includes(key) ? current : [...current, key],
      );
    } else {
      setActiveMenu(item);
      setExpandedMenus(current => current.includes(key) ? current : [...current, key]);
      setCollapsedMenus((current) => current.filter((label) => label !== key));
    }
  };

  const items = visibleItems?.map((item, i) => {
    const key = item.label ?? "";
    const active =
      !collapsedMenus.includes(key) &&
      ((navigation.compactNavigation ? expandedMenus.includes(key) : activeMenu?.label === item.label) || hasActiveRoute(item));
    const styleClass = [
      item.badgeStyleClass,
      active && !item.to ? "active-menuitem" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <AppSubmenuItemSeplag
        key={item.label + "_" + i}
        className={styleClass}
        item={item}
        onMenuClick={props.onMenuItemClick}
        onMenuItemClick={onMenuItemClick}
        active={active}
        routeActive={hasActiveRoute(item)}
        root={props.root}
      />
    );
  });

  return items ? <ul className={props.className}>{items}</ul> : null;
}
