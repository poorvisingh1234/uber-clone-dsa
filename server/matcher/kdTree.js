class KDNode {
  constructor(point, payload, axis, left=null, right=null) {
    this.point = point;     // [lat, lng]
    this.payload = payload; // id
    this.axis = axis;       // 0 or 1
    this.left = left;
    this.right = right;
  }
}

export class KDTree {
  constructor(root=null) { this.root = root; }

  static fromPoints(items) {
    const build = (arr, depth=0) => {
      if (!arr.length) return null;
      const axis = depth % 2;
      arr.sort((a,b)=>a.point[axis]-b.point[axis]);
      const mid = arr.length >> 1;
      return new KDNode(
        arr[mid].point,
        arr[mid].payload,
        axis,
        build(arr.slice(0, mid), depth+1),
        build(arr.slice(mid+1), depth+1)
      );
    };
    return new KDTree(build(items.slice()));
  }

  nearest(point, k=1, distanceFn) {
    const best = [];
    const pushBest = (node, dist) => {
      best.push({ node, dist });
      best.sort((x,y)=>x.dist-y.dist);
      if (best.length > k) best.pop();
    };

    const search = (node) => {
      if (!node) return;
      const d = distanceFn(point, node.point);
      pushBest(node, d);
      const axis = node.axis;
      const goLeft = point[axis] < node.point[axis];
      search(goLeft ? node.left : node.right);
      const planeDist = Math.abs(point[axis] - node.point[axis]);
      if (best.length < k || planeDist < best[best.length-1].dist) {
        search(goLeft ? node.right : node.left);
      }
    };

    search(this.root);
    return best.map(e=>({ point: e.node.point, payload: e.node.payload, dist: e.dist }));
  }
}