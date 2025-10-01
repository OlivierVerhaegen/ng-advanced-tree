import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { Component, Input, Output, EventEmitter, TemplateRef, ContentChild, OnInit, signal, input, WritableSignal } from '@angular/core';

@Component({
  selector: 'advanced-tree',
  imports: [NgTemplateOutlet, CommonModule],
  templateUrl: './advanced-tree.html',
  styleUrl: './advanced-tree.scss',
  inputs: ['nodes', 'allowInternalDragDrop', 'allowExternalDragDrop'],
  outputs: ['expandChange', 'drop']
})
export class AdvancedTree implements OnInit {
  @Input() nodes: TreeNode[] = [];
  @Input() allowInternalDragDrop: boolean = true;
  @Input() allowExternalDragDrop: boolean = true;

  @Output() expandChange = new EventEmitter<{ node: TreeNode, expanded: boolean }>();
  @Output() drop = new EventEmitter<DropEvent>();
  @Output() childrenReorder = new EventEmitter<{ parent: TreeNode, from: number, to: number }>()

  @ContentChild('icon', { read: TemplateRef }) iconTemplate?: TemplateRef<any>;
  @ContentChild('right', { read: TemplateRef }) rightTemplate?: TemplateRef<any>;

  highlightedDropTargetId = signal<string | number | null>(null);
  readonly allowChildrenReorder = input(false);
  draggedChildId = signal<string | number | null>(null);
  draggedParentId = signal<string | number | null>(null);
  readonly dropIndicatorPosition: WritableSignal<DropIndicatorPosition> = signal<DropIndicatorPosition>(null);

  openState = new Map<string | number, boolean>();

  private static externalDragData: { node: TreeNode, source: AdvancedTree } | null = null;

  ngOnInit() {
    this.nodes.forEach(node => this.initOpenState(node));
  }

  private initOpenState(node: TreeNode) {
    if (!this.openState.has(node.id)) {
      this.openState.set(node.id, false);
    }
    node.children?.forEach(child => this.initOpenState(child));
  }

  isOpen(node: TreeNode): boolean {
    return this.openState.get(node.id) ?? false;
  }

  toggleNode(node: TreeNode) {
    const expanded = !this.isOpen(node);
    this.openState.set(node.id, expanded);
    this.expandChange.emit({ node, expanded });
  }

  // Drag and Drop logic
  onDragStart(event: DragEvent, node: TreeNode) {
    event.stopPropagation();
    if (this.allowInternalDragDrop) {
      event.dataTransfer?.setData('application/x-advanced-tree-node', JSON.stringify(node));
      event.dataTransfer!.effectAllowed = 'move';
      AdvancedTree.externalDragData = { node, source: this };
    }
  }

  onDragOver(event: DragEvent, node: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    if (this.allowInternalDragDrop || this.allowExternalDragDrop) {
      event.dataTransfer!.dropEffect = 'move';
    }

    if (node) {
      this.highlightedDropTargetId.set(node.id);
    }
  }

  onDragLeave(event: DragEvent, node: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    if (node) this.highlightedDropTargetId.set(null);
  }

  onDrop(event: DragEvent, targetNode: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    this.highlightedDropTargetId.set(null);
    let draggedNode: TreeNode | null = null;
    let fromExternal = false;
    if (event.dataTransfer?.types.includes('application/x-advanced-tree-node')) {
      try {
        draggedNode = JSON.parse(event.dataTransfer.getData('application/x-advanced-tree-node'));
      } catch {}
      fromExternal = AdvancedTree.externalDragData?.source !== this;
    }
    if (draggedNode) {
      this.drop.emit({
        draggedNode,
        dropTargetNode: targetNode,
        newParentNode: targetNode,
        position: 0,
        fromExternal
      });
    }
    AdvancedTree.externalDragData = null;
  }

  onChildDragStart(event: DragEvent, child: TreeNode, parent: TreeNode) {
    event.stopPropagation();
    this.draggedChildId.set(child.id);
    this.draggedParentId.set(parent.id);
    event.dataTransfer?.setData('application/x-advanced-tree-child', JSON.stringify({ childId: child.id, parentId: parent.id }));
    event.dataTransfer!.effectAllowed = 'move';
  }

  onChildDragOver(event: DragEvent, child: TreeNode, parent: TreeNode, direction: 'over' | 'leave') {
    event.preventDefault();
    event.stopPropagation();

    if (direction === 'leave') {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Calculate mouse position to determine above/below
    const target = event.target as HTMLElement;
    const bounding = target.getBoundingClientRect();
    const offset = event.clientY - bounding.top;
    const position: 'above' | 'below' = offset < bounding.height / 2 ? 'above' : 'below';

    this.dropIndicatorPosition.set({
      parentId: parent.id,
      childId: child.id,
      position
    });
  }

  onChildDrop(event: DragEvent, targetChild: TreeNode, parent: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    const indicator = this.dropIndicatorPosition();
    this.dropIndicatorPosition.set(null);

    const data = event.dataTransfer?.getData('application/x-advanced-tree-child');
    if (data) {
      const { childId, parentId } = JSON.parse(data) as { childId: string | number, parentId: string | number };
      
      if (parentId === parent.id && childId !== targetChild.id) {
        this.reorderChildren(parent, childId, targetChild.id);
      }
    }
    this.draggedChildId.set(null);
    this.draggedParentId.set(null);
  }

  reorderChildren(parent: TreeNode, fromId: string | number, toId: string | number) {
    const children = parent.children ?? [];
    const fromIdx = children.findIndex(c => c.id === fromId);
    const toIdx = children.findIndex(c => c.id === toId);
    if (fromIdx > -1 && toIdx > -1) {
      const reordered = [...children];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      parent.children = reordered;
      // Optionally emit an event here
      this.childrenReorder.emit({ parent, from: fromIdx, to: toIdx });
    }
  }

  trackById(_index: number, node: TreeNode) {
    return node.id;
  }
}

export interface TreeNode {
  id: string | number;
  label: string;
  children?: TreeNode[];
  metadata?: Record<string, any>;
  icon?: string;
  openIcon?: string;
  closedIcon?: string;
  forceShowIcon?: boolean;
  tooltip?: string;
}

export interface DropEvent {
  draggedNode: TreeNode;
  dropTargetNode: TreeNode | null;
  newParentNode: TreeNode | null;
  position: number;
  fromExternal: boolean;
}

/**
 * Represents the current drop indicator position for child reordering.
 * - parentId: the parent node's id
 * - childId: the child node's id where the indicator is shown
 * - position: 'above' | 'below'
 */
type DropIndicatorPosition = {
  parentId: string | number
  childId: string | number
  position: 'above' | 'below'
} | null;