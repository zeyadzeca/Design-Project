import { ResourceRecord } from '../entities/resource.entity';

export interface ResourceVisitor<T> {
  visit(node: ResourceNode): T | void;
}

export class ResourceNode {
  public readonly resource: ResourceRecord;
  public readonly children: ResourceNode[] = [];

  constructor(resource: ResourceRecord) {
    this.resource = resource;
  }

  addChild(child: ResourceNode) {
    this.children.push(child);
  }

  traverse(visitor: ResourceVisitor<unknown>): void {
    visitor.visit(this);
    for (const child of this.children) {
      child.traverse(visitor);
    }
  }

  flatten(): ResourceRecord[] {
    const result: ResourceRecord[] = [];
    this.traverse({
      visit: (node) => {
        result.push(node.resource);
      }
    });
    return result;
  }
}

export function buildResourceTree(resources: ResourceRecord[]): ResourceNode[] {
  const nodes = new Map<number, ResourceNode>();
  const roots: ResourceNode[] = [];

  for (const resource of resources) {
    nodes.set(resource.ResourceID, new ResourceNode(resource));
  }

  for (const resource of resources) {
    const node = nodes.get(resource.ResourceID)!;
    if (resource.ParentResourceID && nodes.has(resource.ParentResourceID)) {
      nodes.get(resource.ParentResourceID)!.addChild(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
