import { Component, signal, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

// import { NgxAdvancedTree, TreeNode, CheckedState } from 'ngx-advanced-tree';
import { NgxAdvancedTree, TreeNode, CheckedState } from '../../../../dist/ngx-advanced-tree'; // For local development

@Component({
  selector: 'app-root',
  imports: [NgxAdvancedTree],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('NGX ADVANCED TREE DEMO');

  window = inject(DOCUMENT).defaultView;
  alert = window?.alert.bind(window) ?? (() => {});

  tree1: TreeNode[] = this.generateTree(
    'Root 1',
    'Tooltip for Root 1',
    1,
    1000
  );

  tree2: TreeNode[] = this.generateTree(
    'Root 2',
    'Tooltip for Root 2',
    // Use same node id's to demonstrate that this should not matter.
    // Up to the user to handle duplicate node on drop from external tree.
    1,
    1000
  );

  handleExpandChange(event: { node: TreeNode, expanded: boolean }) {
    console.log('Expand change event:', event);
  }

  handleCheckedChange(event: { node: TreeNode, checked: CheckedState, fullCheckedState: Record<string | number, CheckedState> }) {
    console.log('Checked change event:', event);
  }

  handleDrop(event: any) {
    // Handle drag/drop logic here
    // event: { draggedNode, dropTargetNode, newParentNode, position, fromExternal }
    // Update tree1/tree2 as needed
    console.log('Drop event:', event);
  }

  handleChildrenReorder(event: any) {
    // Handle children reorder logic here
    // event: { parentNode, reorderedChildren }
    // Update tree1/tree2 as needed
    console.log('Children reorder event:', event);
  }

  handleDropNotAllowed(event: any) {
    console.log('Drop not allowed!', event);
  }

  // HELPERS
  // Helper to generate a random number of children (for a natural tree shape)
  generateChildren(
    currentDepth: number,
    maxDepth: number,
    idCounter: { value: number },
    maxNodes: number
  ): TreeNode[] {
    if (currentDepth >= maxDepth || idCounter.value >= maxNodes) return [];

    // Calculate how many nodes remain available
    const remaining = maxNodes - idCounter.value;

    // Random number of children: at least 3, at most remaining
    const numChildren = Math.min(
      3 + Math.floor(Math.random() * 100), // 3 to 102
      remaining
    );

    // If less than 3 nodes left, still create up to what's possible
    const actualChildren = Math.max(Math.min(numChildren, remaining), 3);

    const children: TreeNode[] = [];

    for (let i = 0; i < actualChildren && idCounter.value < maxNodes; i++) {
      const id = ++idCounter.value;
      const node: TreeNode = {
        id,
        label: `Node ${id}`,
        tooltip: `Tooltip for Node ${id}`,
      };

      // Random metadata
      if (Math.random() < 0.2) {
        node.metadata = { randomKey: Math.floor(Math.random() * 1000) };
      }

      // Recursively generate children
      node.children = this.generateChildren(
        currentDepth + 1,
        maxDepth,
        idCounter,
        maxNodes
      );

      children.push(node);
    }

    return children;
  }

  generateTree(
    rootLabel: string,
    rootTooltip: string,
    startId: number,
    maxNodes: number
  ): TreeNode[] {
    const idCounter = { value: startId };
    const root: TreeNode = {
      id: idCounter.value,
      label: rootLabel,
      tooltip: rootTooltip,
      children: this.generateChildren(startId, 6, idCounter, maxNodes), // depth up to 6
    };
    return [root];
  }
}
