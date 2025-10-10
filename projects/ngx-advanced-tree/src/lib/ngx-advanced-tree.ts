import { Component, TemplateRef, ContentChild, OnInit, ChangeDetectionStrategy, signal, input, output, inject, SkipSelf, Optional } from '@angular/core';
import { NgTemplateOutlet, CommonModule } from '@angular/common';

import { NgxAdvancedTreeDragStateService } from './services/drag-state';

@Component({
  selector: 'ngx-advanced-tree',
  imports: [NgTemplateOutlet, CommonModule],
  templateUrl: './ngx-advanced-tree.html',
  styleUrl: './ngx-advanced-tree.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'role': 'tree'
  }
})
export class NgxAdvancedTree implements OnInit {
  // SERVICES
  // Used to track drag state across multiple tree instances
  protected readonly dragState = inject(NgxAdvancedTreeDragStateService);

  // INPUTS
  /** Optional id of the parent node (if any) */
  protected readonly parentNode = input<TreeNode | null>(null);
  protected readonly parentPath = input<string>("");
  /** Nodes to display in the tree */
  readonly nodes = input<TreeNode[]>([]);
  /** Whether to allow dragging and dropping nodes within the same tree */
  readonly allowInternalDragDrop = input(true);
  /** Whether to allow dragging nodes from outside the tree into the tree */
  readonly allowExternalDragDrop = input(true);
  /** 
   * Whether to allow reordering of child nodes within the same parent node.
   * This argument works together with `reorderPreRender`.
   * Only enabling `allowChildrenReorder` will fire an event on reorder but will not reorder the children in the nodes children array.
   * When `allowChildrenReorder` is enabled together with `reorderPreRender` an event will fire on reorder and the new order will be applied to the nodes children array.  
   * 
   * Default: `true`
   */
  readonly allowChildrenReorder = input(true);
  /** If true, when child nodes are reordered,
   * the new order will be applied before the drop event is emitted 
   * (so the tree will reflect the new order immediately).
   * If false, the new order will need to be applied by the consumer in response to the childrenReorder event.  
   * 
   * Default: `false` 
   */
  readonly reorderPreRender = input(false);
  /** Space to indent child nodes (horizontally) */
  readonly indentPadding = input<string>('1.25rem');
  /** Height of the area above and below a node that can be used to drop a node when reordering */
  readonly reorderDropAreaY = input<string>('0.25rem');
  /**  CSS class to apply to a node when it is a valid drop target (i.e. when dragging over it). */
  readonly dropHighlightClass = input<string>('drop-highlight');
  /** CSS class to apply to the drop indicator shown above a child node when reordering child nodes. */
  readonly dropIndicatorAboveClass = input<string>('child-drop-highlight-above');
  /** CSS class to apply to the drop indicator shown below a child node when reordering child nodes. */
  readonly dropIndicatorBelowClass = input<string>('child-drop-highlight-below');
  /**
   * If `true` the loading indicator is shown when opening a leaf with a lot of children.
   * 
   * Default: `true`
   * 
   * (not yet implemented)
   */
  // readonly useLoadingIndicator = input(true);

  // OUTPUTS
  /** Emitted when a node is expanded or collapsed */
  readonly expandChange = output<{ node: TreeNode, expanded: boolean }>();
  /**  Emitted when a node's checked state changes (only if checkboxes are enabled). */
  readonly checkedChange = output<{ node: TreeNode, checked: CheckedState, fullCheckedState: Record<string | number, CheckedState> }>();
  /** Emitted when a node is dropped onto another node or into the tree (for external drops). */
  readonly drop = output<DropEvent>();
  /** Emitted when child nodes are reordered within the same parent node. */
  readonly childrenReorder = output<{ parent: TreeNode, from: number, to: number }>();
  /** Emitted when a drop action is not allowed due to configuration (e.g. dropping into own parent or descendant). */
  readonly dropNotAllowed = output<{ reason: string, draggedNode: TreeNode | null, targetNode: TreeNode | null }>();


  // TEMPLATES
  @ContentChild('checkbox', { read: TemplateRef }) checkboxTemplate?: TemplateRef<unknown>;
  @ContentChild('icon', { read: TemplateRef }) iconTemplate?: TemplateRef<unknown>;
  @ContentChild('openIcon', { read: TemplateRef }) openIconTemplate?: TemplateRef<unknown>;
  @ContentChild('closedIcon', { read: TemplateRef }) closedIconTemplate?: TemplateRef<unknown>
  @ContentChild('right', { read: TemplateRef }) rightTemplate?: TemplateRef<unknown>;
  // Not yet implemented
  // @ContentChild('loadingIndicator', { read: TemplateRef }) loadingIndicatorTemplate?: TemplateRef<unknown>;

  // INTERNAL STATE
  protected readonly highlightedDropTargetId = signal<string | number | null>(null);
  protected readonly dropIndicatorPosition = signal<DropIndicatorPosition>(null);
  protected readonly openState = signal<Set<string | number>>(new Set())
  protected readonly checkedState = signal<Record<string | number, CheckedState>>({});
  protected readonly root: NgxAdvancedTree;
  protected readonly parent: NgxAdvancedTree | null;
  protected readonly isLoading = signal(false);

  // CONSTRUCTOR
  constructor(@Optional() @SkipSelf() parent: NgxAdvancedTree | null) {
    this.root = parent?.root ?? this;
    this.parent = parent;
  }

  // INITIALIZATION
  ngOnInit() {}

  // CHECKBOX HANDLERS
  protected isChecked(node: TreeNode): CheckedState {
    return this.root.checkedState()[node.id] ?? 'unchecked';
  }

  protected toggleCheckedState(node: TreeNode) {
    const currentState = this.isChecked(node);
    let updatedCheckedState = { ...this.root.checkedState() };
    updatedCheckedState[node.id] = currentState === 'checked' ? 'unchecked' : 'checked';

    if (currentState === 'checked') {
      // Uncheck all children
      const uncheckChildren = (n: TreeNode) => {
        updatedCheckedState[n.id] = 'unchecked';
        n.children?.forEach(uncheckChildren);
      };
      uncheckChildren(node);
    }

    if (currentState === 'unchecked') {
      // Check all children
      const checkChildren = (n: TreeNode) => {
        updatedCheckedState[n.id] = 'checked';
        n.children?.forEach(checkChildren);
      };
      checkChildren(node);
    }

    // Update parents
    const updateParents = (parent: NgxAdvancedTree | null = null) => {
      const parentNode = parent?.parentNode();
      if (!parentNode || !parent) {
        return;
      }

      const childStates = (parentNode.children ?? []).map(c => updatedCheckedState[c.id] ?? 'unchecked');
      const allChecked = childStates.every(c => c === 'checked');
      const someChecked = childStates.some(c => c !== 'unchecked');

      const newState: CheckedState = allChecked ? 'checked' : (someChecked ? 'hasCheckedChild' : 'unchecked');
      updatedCheckedState[parentNode.id] = newState;
      updateParents(parent.parent);
    };
    updateParents(this);

    // Update state
    this.root.checkedState.set(updatedCheckedState);
    this.checkedChange.emit({ node, checked: updatedCheckedState[node.id], fullCheckedState: updatedCheckedState });
  }

  // OPEN/CLOSE HANDLERS
  protected isOpen(node: TreeNode): boolean {
    return this.openState().has(node.id);
  }

  protected toggleNode(node: TreeNode) {
    this.openState.update(set => {
      const newSet = new Set(set);
      newSet.has(node.id) ? newSet.delete(node.id) : newSet.add(node.id);
      return newSet;
    });
    this.expandChange.emit({ node, expanded: this.isOpen(node) });
  }

  // DRAG & DROP HANDLERS
  protected onDragStart(event: DragEvent, node: TreeNode) {
    this.initializeDrag(event, node);
  }

  // Node drag & drop handlers
  protected onDragOver(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    // Get drag state
    const draggedChild = this.dragState.draggedChild();
    const draggedRoot = this.dragState.draggedRoot();
    const draggedPath = this.dragState.draggedPath();
    const targetPath = `${this.parentPath()}/${node.id}`;

    if (!draggedChild || !draggedRoot || !draggedPath) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    if (!this.isDropAllowed(draggedChild, draggedPath, node, targetPath, draggedRoot, this.root)) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    event.dataTransfer!.dropEffect = 'move';
    this.highlightedDropTargetId.set(node.id);
  }

  protected onDragLeave(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();
    if (node) this.highlightedDropTargetId.set(null);
  }

  protected onDrop(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    // All checks done in onDragOver, this.highlightedDropTargetId is only set if drop is allowed
    if (this.highlightedDropTargetId() !== node.id) return;

    const draggedNode = this.dragState.draggedChild();
    const fromExternal = this.dragState.draggedRoot() !== this.root;

    // Drop only if we have a draggedChildId
    if (draggedNode === null) return;

    this.drop.emit({
      draggedNode,
      dropTargetNode: node,
      fromExternal
    });

    this.highlightedDropTargetId.set(null);
    this.dragState.clear();
  }

  // Child node drag & drop handlers (for reordering within the same parent)
  protected onChildDragStart(event: DragEvent, child: TreeNode, parent: TreeNode) {
    this.initializeDrag(event, child);
  }

  protected onChildDragOver(event: DragEvent, child: TreeNode, parent: TreeNode, direction: 'over' | 'leave') {
    event.preventDefault();
    event.stopPropagation();

    // Only allow if reordering is allowed
    if (!this.allowChildrenReorder()) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Clear if leaving
    if (direction === 'leave') {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Get drag state
    const draggedChild = this.dragState.draggedChild();
    const draggedRoot = this.dragState.draggedRoot();
    const draggedPath = this.dragState.draggedPath();
    const targetPath = `${this.parentPath()}/${parent.id}/${child.id}`;

    if (!draggedChild || !draggedRoot || !draggedPath) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Never allow reordering from an external tree
    if (this.isExternal(draggedRoot, this.root)) {
      this.dropIndicatorPosition.set(null);
      this.dropNotAllowed.emit({ reason: 'Reordering from external tree not allowed', draggedNode: draggedChild, targetNode: child });
      return;
    }

    // Don't allow drop into grandparents for reorder as of now because then we need to update paths
    if (!this.isDropAllowed(draggedChild, draggedPath, child, targetPath, draggedRoot, this.root, false)) {
      this.dropIndicatorPosition.set(null);
      return;
    }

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

  protected onChildDrop(event: DragEvent, targetChild: TreeNode, parent: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    const draggedChild = this.dragState.draggedChild();
    const dropIndicatorPosition = this.dropIndicatorPosition();
    // All checks done in onChildDragOver, this.dropIndicatorPostion is only set if drop is allowed
    if (!dropIndicatorPosition || !draggedChild) return;

    this.reorderChildren(parent, draggedChild.id, targetChild.id, this.dropIndicatorPosition()!.position);
    
    this.dropIndicatorPosition.set(null);
    this.dragState.clear();
  }

  protected reorderChildren(parent: TreeNode, fromId: string | number, toId: string | number, position: 'above' | 'below' = 'above') {
    const children = parent.children ?? [];
    const fromIdx = children.findIndex(c => c.id === fromId);
    const toIdx = children.findIndex(c => c.id === toId);
    if (fromIdx > -1 && toIdx > -1) {
      const reordered = [...children];
      const [moved] = reordered.splice(fromIdx, 1);
      let insertIdx = position === 'below' ? toIdx + 1 : toIdx;
      if (fromIdx < insertIdx) insertIdx--;
      reordered.splice(insertIdx, 0, moved);
      if (this.reorderPreRender()) {
        parent.children = reordered;
      }
      this.childrenReorder.emit({ parent, from: fromIdx, to: insertIdx });
    }
  }

  // GUARDS AND HELPERS
  protected isDropAllowed(source: TreeNode, sourcePath: string, target: TreeNode, targetPath: string, sourceRoot: NgxAdvancedTree = this.root, targetRoot: NgxAdvancedTree = this.root, allowDropInGrandparents: boolean = true): boolean {
    const sourcePathArray = sourcePath.split('/');
    const sourceChildPathIndex = sourcePathArray.indexOf(source.id.toString());
    const targetPathIndex = sourcePathArray.indexOf(target.id.toString());
    const isExternal = this.isExternal(sourceRoot, targetRoot);

    // Only allow drag over if internal or external drag/drop is allowed
    if ((!this.allowExternalDragDrop() && isExternal) ||
        (!this.allowInternalDragDrop() && !isExternal)) {
      this.dropNotAllowed.emit({ reason: 'Drag & drop not allowed by configuration', draggedNode: source, targetNode: target });
      return false;
    }

    // Don't allow drop into self
    if (targetPathIndex - sourceChildPathIndex === 0 && !isExternal) {
      this.dropNotAllowed.emit({ reason: 'Cannot drop into self', draggedNode: source, targetNode: target });
      return false;
    }

    // Don't allow drop into descendant
    if (targetPath.includes(source.id.toString()) && !isExternal) {
      this.dropNotAllowed.emit({ reason: 'Cannot drop into descendant', draggedNode: source, targetNode: target });
      return false;
    }

    // Don't allow drop in direct parent (but still allow drop into grandparents)
    if (allowDropInGrandparents && targetPathIndex > -1 && targetPathIndex === sourceChildPathIndex -1 && !isExternal) {
      this.dropNotAllowed.emit({ reason: 'Cannot drop into direct parent', draggedNode: source, targetNode: target });
      return false;
    }

    // Don't allow drop in direct parent and grandparents
    if (!allowDropInGrandparents && targetPathIndex > -1 && targetPathIndex <= sourceChildPathIndex - 1 && !isExternal) {
      this.dropNotAllowed.emit({ reason: 'Cannot drop into parent or grandparent', draggedNode: source, targetNode: target });
      return false
    }

    return true;
  }

  /**
   * Returns true if sourceRoot and targetRoot are different (i.e. drag/drop is between different trees).
   */
  protected isExternal(sourceRoot: NgxAdvancedTree, targetRoot: NgxAdvancedTree = this.root): boolean {
    return sourceRoot !== targetRoot;
  }

  /**
   * Finds a node by id in the tree
   */
  protected findNodeById(id: string | number, nodes: TreeNode[]): TreeNode | null {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = this.findNodeById(id, node.children);
        if (found) return found;
      }
    }
    return null;
  }

  protected trackById = (_: number, node: TreeNode) => node.id;

  /**
   * Initializes drag state when dragging starts on a node (root or child).
   */
  private initializeDrag(event: DragEvent, node: TreeNode) {
    event.stopPropagation();
    // Note: setting dataTransfer data is required for drag & drop to work in some browsers (e.g. Firefox)
    // but the data itself is not used in this implementation because we use a shared service to track drag state.
    event.dataTransfer?.setData('application/x-advanced-tree-node', JSON.stringify(node));
    event.dataTransfer!.effectAllowed = 'move';
    // Set draggedChildId and draggedParentId for root or any node
    this.dragState.draggedChild.set(node);
    this.dragState.draggedPath.set(`${this.parentPath()}/${node.id}`);
    this.dragState.draggedParent.set(this.parentNode());
    this.dragState.draggedRoot.set(this.root);
  }
}

type DropIndicatorPosition = {
  parentId: string | number;
  childId: string | number;
  position: 'above' | 'below';
} | null;

export type CheckedState = 'checked' | 'hasCheckedChild' | 'unchecked';

export interface TreeNode {
  /**
   * Unique identifier for the node (within the tree)
   */
  id: string | number;
  /**
   * Label to display for the node
   */
  label: string;
  /**
   * Child nodes (if any)
   */
  children?: TreeNode[];
  /**
   * Optional metadata associated with the node (not used by the tree component itself).
   * Will be passed through in events such as drop and childrenReorder.
   */
  metadata?: Record<string, unknown>;
  /**
   * Optional tooltip to show when hovering over the node
   */
  tooltip?: string;
}

export interface DropEvent {
  draggedNode: TreeNode;
  dropTargetNode: TreeNode | null;
  fromExternal: boolean;
}