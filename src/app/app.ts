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
      openIcon: '📂',
      closedIcon: '📁',
      tooltip: 'Root folder',
      children: [
        { id: 2, label: 'Child 1', icon: '🗎', tooltip: 'File 1', openIcon: '📂', closedIcon: '📁',
          children: [{ id: 5, label: 'Child 5', icon: '🗎', tooltip: 'File 5' },
        { id: 6, label: 'Child 6', icon: '🗎', tooltip: 'File 6' }]},
        { id: 3, label: 'Child 2', icon: '🗎', tooltip: 'File 2' },
        { id: 4, label: 'Child 3', icon: '🗎', tooltip: 'File 3' }
      ]
    }
  ];

  tree2: TreeNode[] = [
    {
      id: 'a',
      label: 'Root 2',
      openIcon: '📂',
      closedIcon: '📁',
      tooltip: 'Another root',
      children: [
        { id: 'b', label: 'Child A', icon: '🗎', tooltip: 'File A' }
      ]
    }
  ];

  handleExpandChange(event: { node: TreeNode, expanded: boolean }) {
    // Optionally handle expand/collapse
  }

  handleDrop(event: any) {
    // Handle drag/drop logic here
    // event: { draggedNode, dropTargetNode, newParentNode, position, fromExternal }
    // Update tree1/tree2 as needed
    console.log('Drop event:', event);
  }
}
