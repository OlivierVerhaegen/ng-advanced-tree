import { Component, DOCUMENT, inject, InjectionToken, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { TreeNode, AdvancedTree } from './components/advanced-tree/advanced-tree';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [AdvancedTree, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('ng-advanced-tree-demo');

  window = inject(DOCUMENT).defaultView;
  alert = window?.alert.bind(window) ?? (() => {});

  // Helper to generate a random number of children (for a natural tree shape)
  generateChildren(
    currentDepth: number,
    maxDepth: number,
    idCounter: { value: number },
    maxNodes: number
  ): TreeNode[] {
    if (currentDepth >= maxDepth || idCounter.value >= maxNodes) return [];

    const numChildren = 3 + Math.floor(Math.random() * 10000); // between 3–12 typically
    const children: TreeNode[] = [];

    for (let i = 0; i < numChildren && idCounter.value < maxNodes; i++) {
      const id = ++idCounter.value;
      console.log('Generating node', id);
      const node: TreeNode = {
        id,
        label: `Node ${id}`,
        tooltip: `Tooltip for Node ${id}`,
      };

      // randomly add metadata
      if (Math.random() < 0.2) {
        node.metadata = { randomKey: Math.floor(Math.random() * 1000) };
      }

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


  tree1: TreeNode[] = this.generateTree('Root 1', 'The root node', 1, 1000000);
  tree2: TreeNode[] = this.generateTree('Root 2', 'Another root node', 1, 50000);

  handleExpandChange(event: { node: TreeNode, expanded: boolean }) {
    // Optionally handle expand/collapse
    console.log('Expand change event:', event);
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
    this.alert('Drop not allowed!');
  }
}
