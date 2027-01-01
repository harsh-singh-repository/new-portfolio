"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Contain a crashing preview.
 *
 * A class component, because this is the one thing hooks cannot do: React
 * only routes render errors to `getDerivedStateFromError` /
 * `componentDidCatch`. A `try`/`catch` inside a function component does not
 * catch errors thrown by its children — they propagate past it and unmount
 * the whole tree.
 *
 * The point is blast radius: a prop combination a component mishandles should
 * spoil one panel, not blank the documentation page around it.
 */
interface Props {
  name: string;
  children: ReactNode;
  /** Changing this resets the boundary, e.g. when controls change. */
  resetKey?: string;
}

interface State {
  error: Error | null;
  resetKey?: string;
}

export class PreviewErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    // Let the user recover by changing a control, rather than stranding the
    // panel in its failed state until a full reload.
    if (props.resetKey !== state.resetKey) {
      return { error: null, resetKey: props.resetKey };
    }
    return null;
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surfaced in the console for whoever is building the component; there is
    // no value in reporting a preview crash anywhere else.
    console.error(`Preview for ${this.props.name} crashed:`, error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="text-center">
          <p className="font-mono text-[0.6875rem] text-accent-red">
            {this.props.name} failed to render with these props.
          </p>
          <p className="mt-1 font-mono text-[0.625rem] text-content-muted">
            {this.state.error.message}
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
