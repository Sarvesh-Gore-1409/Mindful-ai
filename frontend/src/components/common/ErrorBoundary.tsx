import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorMessage } from '@/components/common/ErrorMessage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    void error;
    void info;
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="page-container">
          <ErrorMessage
            title="Application Error"
            message="An unexpected rendering error occurred. Please reload the page."
          />
        </main>
      );
    }
    return this.props.children;
  }
}
