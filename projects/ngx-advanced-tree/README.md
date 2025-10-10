# 🌳 Ngx Advanced Tree

> **Ngx Advanced Tree** is a highly customizable Angular tree component that supports **nested nodes**, **drag & drop**, **cross-tree drag & drop**, **reordering**, **checkboxes**, and **template customization** — all built with **Angular Signals** and **OnPush change detection** for maximum performance.



## 🚀 Features

- ✅ **Recursive tree rendering** with unlimited nesting  
- 🖱️ **Drag & drop** support:
  - Internal reordering within the same tree  
  - External drag & drop between multiple tree instances  
  - Configurable drag/drop behavior  
- 📦 **Customizable templates** (`checkbox`, `icon`, `right`, etc.)
- 🪄 **Configurable reorder logic** (`allowChildrenReorder`, `reorderPreRender`)
- ⚡ **Signal-based state management** (no zones, minimal overhead)
- 🎯 **Events** for expand/collapse, drop, reorder, and invalid actions
- 💅 **CSS class inputs** for easy styling and customization



## 📦 Installation

```bash
npm install ngx-advanced-tree
```



## 🧩 Basic Setup

Import the component in your feature module:

```ts
import { NgxAdvancedTree } from 'ngx-advanced-tree';

@NgModule({
  imports: [NgxAdvancedTree],
})
export class AppModule {}
```



## 🪶 Basic Usage

```html
<ngx-advanced-tree
  [nodes]="treeData"
  (drop)="onDrop($event)"
  (childrenReorder)="onReorder($event)"
  (expandChange)="onExpand($event)">
</ngx-advanced-tree>
```

```ts
import { Component } from '@angular/core';
import { TreeNode, DropEvent } from 'ngx-advanced-tree';

@Component({
  selector: 'app-tree-demo',
  templateUrl: './tree-demo.component.html'
})
export class TreeDemoComponent {
  treeData: TreeNode[] = [
    {
      id: 1,
      label: 'Root',
      children: [
        { id: 2, label: 'Child 1' },
        { id: 3, label: 'Child 2' },
      ]
    }
  ];

  onDrop(event: DropEvent) {
    console.log('Dropped:', event);
  }

  onReorder(event: any) {
    console.log('Children reordered:', event);
  }

  onExpand(event: any) {
    console.log('Expand change:', event);
  }
}
```



## 🎨 Custom Templates

You can pass custom templates for different tree sections using `ng-template` references:

```html
<ngx-advanced-tree [nodes]="treeData">
  <ng-template #checkbox let-node let-checkedState="checkedState">
    <input type="checkbox" [checked]="checkedState === 'checked'" [indeterminate]="checkedState === 'hasCheckedChild'" />
  </ng-template>

  <ng-template #icon let-node>
    <span class="node-icon">📁</span>
  </ng-template>

  <ng-template #right let-node>
    <button (click)="deleteNode(node)">🗑️</button>
  </ng-template>
</ngx-advanced-tree>
```

### Supported Templates

| Template Name | Context | Description |
|-|-|-|
| `#checkbox` | `let-node`, `let-checkedState` | Custom checkbox or selection element. Possible values for checked state: 'checked', 'hasCheckedChild', 'unchecked' |
| `#icon` | `let-node` | Icon shown before the node label |
| `#openIcon` | `let-node` | Icon shown when node is expanded |
| `#closedIcon` | `let-node` | Icon shown when node is collapsed |
| `#right` | `let-node` | Template shown on the right side of the node |



## ⚙️ Input Properties

| Input | Type | Default | Description |
|-|-|-|-|
| `nodes` | `TreeNode[]` | `[]` | Nodes to display in the tree |
| `parentNode` | `TreeNode \| null` | `null` | Used internally for recursion |
| `parentPath` | `string` | `""` | Used internally for drag/drop |
| `allowInternalDragDrop` | `boolean` | `true` | Allow drag/drop within the same tree |
| `allowExternalDragDrop` | `boolean` | `true` | Allow drag/drop between trees |
| `allowChildrenReorder` | `boolean` | `true` | Allow reordering within the same parent |
| `reorderPreRender` | `boolean` | `false` | Whether to reorder children before emitting event |
| `indentPadding` | `string` | `'1.25rem'` | Horizontal indentation for child nodes |
| `reorderDropAreaY` | `string` | `'0.25rem'` | Height of reorder drop zone |
| `dropHighlightClass` | `string` | `'drop-highlight'` | CSS class when hovering a valid drop target |
| `dropIndicatorAboveClass` | `string` | `'child-drop-highlight-above'` | CSS class for reorder indicator above node |
| `dropIndicatorBelowClass` | `string` | `'child-drop-highlight-below'` | CSS class for reorder indicator below node |



## 📡 Output Events

| Event | Payload | Description |
|--|-|-|
| `expandChange` | `{ node: TreeNode, expanded: boolean }` | Fires when a node is expanded or collapsed |
| `drop` | `DropEvent` | Fires when a node is dropped onto another node or tree |
| `childrenReorder` | `{ parent: TreeNode, from: number, to: number }` | Fires when child nodes are reordered |
| `dropNotAllowed` | `{ reason: string, draggedNode: TreeNode, targetNode: TreeNode }` | Fires when a drop is blocked |



## 🧠 Types

```ts
export interface TreeNode {
  id: string | number;
  label: string;
  children?: TreeNode[];
  metadata?: Record<string, unknown>;
  tooltip?: string;
}

export interface DropEvent {
  draggedNode: TreeNode;
  dropTargetNode: TreeNode | null;
  fromExternal: boolean;
}
```



## 🧱 Styling

The component exposes a few default CSS classes you can override globally:

```scss
.drop-highlight {
  background-color: rgba(100, 150, 255, 0.2);
}

.child-drop-highlight-above {
  border-top: 2px solid #007bff;
}

.child-drop-highlight-below {
  border-bottom: 2px solid #007bff;
}
```

You can also pass your own class names via inputs (`dropHighlightClass`, etc.).



## 🧩 Advanced Example: Two Tree Instances with Cross-Drop

```html
<div class="tree-container">
  <ngx-advanced-tree
    [nodes]="treeA"
    [allowExternalDragDrop]="true"
    (drop)="onDrop('A', $event)">
  </ngx-advanced-tree>

  <ngx-advanced-tree
    [nodes]="treeB"
    [allowExternalDragDrop]="true"
    (drop)="onDrop('B', $event)">
  </ngx-advanced-tree>
</div>
```

```ts
onDrop(targetTree: 'A' | 'B', event: DropEvent) {
  console.log(`Dropped on Tree ${targetTree}`, event);
  // Move node between trees here
}
```



## 🧰 Performance Notes

- Designed with **OnPush change detection**  
- Uses **Angular Signals** for reactive state updates  
- Avoids deep re-renders by tracking only changed parts of the tree  
- Efficient even for **large trees (10k+ nodes)** if used with virtual scroll (coming soon)



## 🧩 Planned Features

- Virtual scrolling  
- Async loading indicator  
- Keyboard navigation  
- Node selection API  
- Tree filtering/search  



## 🪪 License

MIT © 2025 — **Ngx Advanced Tree**
