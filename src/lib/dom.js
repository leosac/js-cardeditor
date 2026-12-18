import React from "react";
import { createRoot } from "react-dom/client";
import { pixiEventsLoaded } from '../pixi-init';
import "../i18n";
import { CardDesigner } from "./index";

void pixiEventsLoaded;

// React root of each container, to update it when the editor is created again on the same container
const roots = new WeakMap();

function createCardEditor(domContainer, props) {
  if (props === undefined) {
    props = {
      theme: domContainer.dataset.theme || 'light',
      enableDownload: domContainer.dataset.enableDownload === 'true',
      enablePrint: domContainer.dataset.enablePrint === 'true',
      enablePreview3D: domContainer.dataset.enablePreview3d !== 'false',
      enableLoad: domContainer.dataset.enableLoad === 'true',
      enableName: domContainer.dataset.enableName === 'true',
      allowBackSide: domContainer.dataset.allowBackSide === 'true'
    };
  }
  const el = React.createElement(CardDesigner, props);
  if (!roots.has(domContainer)) {
    roots.set(domContainer, createRoot(domContainer));
  }
  roots.get(domContainer).render(el);
  return el;
}

document.querySelectorAll('.cardeditor')
  .forEach(domContainer => {
    createCardEditor(domContainer);
  });

export { createCardEditor };