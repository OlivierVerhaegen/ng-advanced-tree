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

  tree1: TreeNode[] = [
    {
      id: 1,
      label: 'Root 1',
      tooltip: 'Root folder',
      children: [
        { id: 2, label: 'Child 1', tooltip: 'File 1',
          children: [{ id: 5, label: 'Child 5', tooltip: 'File 5' },
        { id: 6, label: 'Child 6', tooltip: 'File 6' }]},
        { id: 3, label: 'Child 2', tooltip: 'File 2' },
        { id: 4, label: 'Child 3', tooltip: 'File 3', metadata: { test: 123, id: 88} }
      ]
    }
  ];

  tree2: TreeNode[] = [
    {
      id: 1,
      label: 'Root 2',
      tooltip: 'Another root',
      children: [
        { id: 2, label: 'Child A', tooltip: 'File A' }
      ]
    }
  ];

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
