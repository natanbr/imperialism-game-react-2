import React, { useId } from "react";
import { Card } from "../../card/Card";
import type { Order } from "@/engine";
import { submitAndSay } from "@/hooks/tileClickOrders";

export interface UnitQuestion {
  title: string;
  consequence: string;
  confirm: string;
  keep: string;
  orders: readonly Order[];
  /** Run once every order was accepted (the army's Disband drops its picks, as the Army card does). */
  after?: () => void;
}

/** Sends each order, a refusal said on the map, stopping at the first (FR-387); whether all were taken. */
export const sendAll = (orders: readonly Order[]): boolean => orders.every((order) => submitAndSay(order).ok);

/**
 * FR-1300, FR-1304: the question a unit button asks before an order that cannot be taken back (Disband, Cancel a job):
 * the one card, its answers in the footer; the focus starts on the keep answer. Each order is said on the map if refused,
 * stopping at the first refusal (FR-387).
 */
export const QuestionCard: React.FC<{ question: UnitQuestion; onDone: () => void }> = ({ question, onDone }) => {
  const textId = useId();
  const confirm = () => {
    onDone();
    if (sendAll(question.orders)) question.after?.();
  };
  return (
    <Card title={question.title} describedBy={textId} onClose={onDone} showClose={false} initialFocus="last-control"
      overlayClassName="question-overlay" className="question-card" bodyClassName="question-body" portal
      footer={
        <>
          <button type="button" className="btn btn-danger" onClick={confirm}>{question.confirm}</button>
          <button type="button" className="btn btn-plain" onClick={onDone}>{question.keep}</button>
        </>
      }>
      <p id={textId} className="question-text">{question.consequence}</p>
    </Card>
  );
};
