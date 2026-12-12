"use client";
import React, { useId } from "react";
import { InkPicture } from "../art/ArtPicture";
import { Modal, type ModalProps } from "../Modal";
import styles from "./Card.module.css";

/**
 * FR-1300 (owner 2026-12-11: "all popups should have the same card style ... make a generic component for card and pops
 * to reuse"): the one banner of every popup, flush at its top and its full width, on the kit's ribbon: the popup's
 * picture, its title (the dialog's name), what the popup adds on the title's baseline (`heading`), its figures or icon
 * buttons at the right (`actions`) and the Close ×. No box, margin or second header inside. City building popups pass
 * their level and Upgrade icon through `heading` and `actions` (BuildingBanner.tsx).
 */
export interface CardBannerProps {
  titleId: string;
  title: React.ReactNode;
  /** The picture's art file, or an element (a flag); decorative, the title names the popup. */
  icon?: string | React.ReactNode;
  /** The picture's size in px (48 by default). */
  iconSize?: number;
  /** After the title, on its baseline: "Level 2", "+4 next turn". */
  heading?: React.ReactNode;
  /** At the right, before the ×: figures ("Force size 4"), icon buttons. */
  actions?: React.ReactNode;
  /** Without it the banner has no × (Game over). */
  onClose?: () => void;
  /** The ×'s accessible name; "Close <title>" for a text title. */
  closeLabel?: string;
  closeRef?: React.Ref<HTMLButtonElement>;
  /** The × 's tooltip, where it says more than its name ("an offer not answered by End Turn is refused"). */
  closeTitle?: string;
  className?: string;
}

export const CardBanner: React.FC<CardBannerProps> = ({ titleId, title, icon, iconSize = 48, heading, actions, onClose, closeLabel, closeRef, closeTitle, className }) => (
  <header className={className ? `${styles.banner} ${className}` : styles.banner} data-testid="popup-banner" data-popup-banner="">
    {typeof icon === "string" ? <InkPicture src={icon} alt="" size={iconSize} className={styles.picture} /> : icon}
    <span className={styles.heading}>
      <h2 id={titleId} className={styles.title}>{title}</h2>
      {heading}
    </span>
    <span className={styles.spacer} />
    {actions}
    {onClose && (
      <button ref={closeRef} type="button" className={styles.close} onClick={onClose} title={closeTitle}
        aria-label={closeLabel ?? (typeof title === "string" ? `Close ${title}` : "Close")}>
        <span aria-hidden="true">×</span>
      </button>
    )}
  </header>
);

export interface CardProps extends Omit<ModalProps, "titleId" | "children" | "className" | "overlayClassName"> {
  title: React.ReactNode;
  /** The title's id when the caller needs it (aria-describedby elsewhere); one is made otherwise. */
  titleId?: string;
  icon?: CardBannerProps["icon"];
  iconSize?: number;
  heading?: React.ReactNode;
  actions?: React.ReactNode;
  closeLabel?: string;
  closeRef?: React.Ref<HTMLButtonElement>;
  /** The × 's tooltip, where it says more than its name. */
  closeTitle?: string;
  /** False: no × in the banner while Escape and the backdrop still call `onClose` (a report whose own button closes it). */
  showClose?: boolean;
  /** The banner's own class (a banner that wraps its buttons on a narrow window); the banner's defaults are at no specificity. */
  bannerClassName?: string;
  /** The card's own size and layout (width); the frame, banner and paper are the card's. */
  className?: string;
  /** The body's own class (padding, grid); it scrolls when the card is taller than the window. */
  bodyClassName?: string;
  /** The backdrop's class, for a card that must stack over another (z-index); the card's own by default. */
  overlayClassName?: string;
  /** Under the body, outside its scroll: the popup's answers (Yes / No). */
  footer?: React.ReactNode;
  /** The footer's own class (wrapping, a button pushed to the end); the card's footer defaults are at no specificity. */
  footerClassName?: string;
  /** A test id on the dialog box. */
  testId?: string;
  children?: React.ReactNode;
}

/**
 * FR-1300: every popup of the game is a Card: the one Modal (focus, Escape, backdrop, FR-236) holding the one banner
 * (CardBanner) flush at its top, then its body on the paper, then an optional footer. The frame is the kit's (globals.css
 * .game-dialog); the card adds no padding around the banner.
 */
export const Card: React.FC<CardProps> = ({
  title,
  titleId,
  icon,
  iconSize,
  heading,
  actions,
  closeLabel,
  closeRef,
  closeTitle,
  showClose = true,
  bannerClassName,
  className,
  bodyClassName,
  overlayClassName,
  footer,
  footerClassName,
  testId,
  children,
  onClose,
  ...modal
}) => {
  const ownId = useId();
  const id = titleId ?? ownId;
  return (
    <Modal {...modal} titleId={id} onClose={onClose} overlayClassName={overlayClassName ?? styles.overlay}
      className={className ? `${styles.card} ${className}` : styles.card}>
      <CardBanner titleId={id} title={title} icon={icon} iconSize={iconSize} heading={heading} actions={actions} onClose={showClose ? onClose : undefined}
        closeLabel={closeLabel} closeRef={closeRef} closeTitle={closeTitle} className={bannerClassName} />
      <div className={bodyClassName ? `${styles.body} ${bodyClassName}` : styles.body} data-testid={testId ? `${testId}-body` : "card-body"}>
        {children}
      </div>
      {footer && <footer className={footerClassName ? `${styles.footer} ${footerClassName}` : styles.footer}>{footer}</footer>}
    </Modal>
  );
};

/** A figure in a banner's actions: "Force size 4" in the ribbon's light ink. */
export const BannerFigure: React.FC<{ children: React.ReactNode; testId?: string; title?: string }> = ({ children, testId, title }) => (
  <span className={styles.figure} data-testid={testId} title={title}>{children}</span>
);

export default Card;
