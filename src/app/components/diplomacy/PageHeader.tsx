"use client";
import React from "react";
import type { CountryId } from "@/engine";
import { NationFlag } from "../NationFlag";
import page from "./CountryPage.module.css";

interface Props {
  nameId: string;
  /** The country shown; none on a page of its own (Grants, Trade by good). */
  country?: { id: CountryId; name: string };
  /** The page's title where it shows no country. */
  title?: string;
  /** "Great Power", "Our country", "The world as they see it". */
  kind?: string;
  children?: React.ReactNode;
}

/** FR-1761: the head of the page beside the map: the country's flag, name and kind, and the page's buttons at the right. */
export const PageHeader: React.FC<Props> = ({ nameId, country, title, kind, children }) => (
  <header className={page.header}>
    {country && (
      <span className={page.flag}>
        <NationFlag nationId={country.id} size="large" />
      </span>
    )}
    <div className={page.headerName}>
      <h3 id={nameId} data-testid="band-title">
        {country?.name ?? title}
      </h3>
      {kind && <p data-testid="band-kind">{kind}</p>}
    </div>
    <div className={page.headerButtons}>{children}</div>
  </header>
);
