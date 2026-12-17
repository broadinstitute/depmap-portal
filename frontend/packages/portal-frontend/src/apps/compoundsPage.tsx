import "src/public-path";
import * as React from "react";
import * as ReactDOM from "react-dom";
import ErrorBoundary from "src/common/components/ErrorBoundary";
import CompoundsPage from "src/compounds/components/CompoundsPage";

const container = document.getElementById("react-compounds-page");
if (!container) {
  throw new Error(`Expected a <div> with id "react-compounds-page"`);
}

ReactDOM.render(
  <ErrorBoundary>
    <CompoundsPage />
  </ErrorBoundary>,
  container
);
