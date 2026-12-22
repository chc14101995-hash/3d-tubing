/* TubeBendSheet is the reference for bend-plane normals and bend-sheet layout.
 * This implementation works directly from XYZ vertices and signed rotations.
 */
const Geometry = (() => {
  const epsilon = 1e-8;
  const radians = Math.PI / 180;
  const add = (a, b) => a.map((value, i) => value + b[i]);
  const sub = (a, b) => a.map((value, i) => value - b[i]);
  const scale = (a, s) => a.map(value => value * s);
  const norm = a => Math.hypot(...a);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const cross = ([x, y, z], [a, b, c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  function unit(a) {
    const length = norm(a);
    if (length < epsilon) throw Error('Hai điểm trùng nhau hoặc hướng bằng 0.');
    return scale(a, 1 / length);
  }
  const angle = (a, b) => Math.atan2(norm(cross(a, b)), dot(a, b));
  const signedAngle = (a, b, axis) => Math.atan2(dot(axis, cross(a, b)), dot(a, b));

  function measureOffset([x, y, z], selectedAngle) {
    if (![x,y,z].every(Number.isFinite) || x < 0 || Math.hypot(x,y,z) < epsilon) {
      throw Error('Nhập ΔX không âm và ít nhất một khoảng cách khác 0.');
    }
    if (selectedAngle !== null && !(selectedAngle > 0 && selectedAngle <= 90)) {
      throw Error('Góc bend phải lớn hơn 0° và tối đa 90°.');
    }
    const offset = Math.hypot(y,z);
    const measuredAngle = Math.atan2(offset,x) / radians;
    const bend = offset < epsilon ? 0 : selectedAngle ?? measuredAngle;
    const run = bend === 0 ? x : bend === 90 ? 0 : selectedAngle === null ? x : offset/Math.tan(bend*radians);
    const travel = Math.hypot(run,offset);
    const remaining = x-run;
    const slope = Math.atan2(z,Math.hypot(run,y))/radians;
    const plane = bend === 0 ? null : Math.atan2(z,y)/radians;
    const lead = Math.max(0,remaining/2);
    const points = bend === 0 ? [[0,0,0],[x,0,0]] :
      [[0,0,0],[lead,0,0],[lead+run,y,z],[x,y,z]];
    return {offset,measuredAngle,bend,run,travel,remaining,slope,plane,points};
  }

  function route(a, b, u, v, offsetAngle) {
    const delta = sub(b, a);
    if (norm(delta) < epsilon) throw Error('Hai đầu A và B phải khác nhau.');
    const axial = dot(delta, u);
    const lateral = sub(delta, scale(u, axial));
    const offset = norm(lateral);
    const c = dot(u, v);
    if (norm(cross(u, v)) < epsilon && c > 0) {
      if (axial <= epsilon) throw Error('B nằm phía sau A theo hướng ống. Hãy dùng điểm trung gian.');
      if (offset < epsilon) return {points: [a, b], mode: 'Đoạn thẳng'};
      const advance = offsetAngle === 90 ? 0 : offset / Math.tan(offsetAngle * radians);
      const endLength = (axial - advance) / 2;
      if (endLength <= epsilon) throw Error('Thiếu khoảng chạy cho offset. Thử góc lớn hơn hoặc đổi tuyến.');
      return {
        points: [a, add(a, scale(u, endLength)), sub(b, scale(v, endLength)), b],
        mode: 'Offset hai bend'
      };
    }
    const denominator = dot(cross(u, v), cross(u, v));
    if (denominator < epsilon) throw Error('Hai hướng ngược nhau. Hãy định tuyến qua các điểm trung gian.');
    const last = dot(delta, v);
    const startLength = (axial - c * last) / denominator;
    const endLength = (last - c * axial) / denominator;
    const corner = add(a, scale(u, startLength));
    if (startLength <= epsilon || endLength <= epsilon ||
        norm(sub(corner, sub(b, scale(v, endLength)))) > 1e-6) {
      throw Error('Hai trục đầu ống không giao nhau đúng chiều. Hãy dùng điểm trung gian.');
    }
    return {points: [a, corner, b], mode: 'Một bend'};
  }

  function calculate({a, b, start, end, waypoints, radius, minimum, offsetAngle}) {
    if (![a,b,start,end,...(waypoints || [])].every(p => p.length === 3 && p.every(Number.isFinite)) ||
        !Number.isFinite(radius) || radius <= 0 || !Number.isFinite(minimum) || minimum < 0 ||
        !(offsetAngle > 0 && offsetAngle <= 90)) throw Error('Kiểm tra tọa độ, CLR, góc offset và đoạn thẳng tối thiểu.');
    const first = unit(start);
    const last = unit(end);
    const {points, mode} = waypoints?.length ?
      {points: [a, ...waypoints, b], mode: 'Theo điểm trung gian'} : route(a,b,first,last,offsetAngle);
    const vectors = points.slice(1).map((p,i) => sub(p, points[i]));
    const directions = vectors.map(unit);
    if (angle(first,directions[0]) > 1e-6 || angle(last,directions.at(-1)) > 1e-6) {
      throw Error('Đoạn đầu hoặc cuối không khớp với hướng fitting đã chọn.');
    }
    const bends = points.slice(1,-1).map((vertex,i) => {
      const incoming = directions[i];
      const outgoing = directions[i+1];
      const theta = angle(incoming,outgoing);
      if (theta < 1e-6 || theta > Math.PI - 1e-6) {
        throw Error('Đỉnh ' + (i+1) + ' thẳng hàng hoặc quay đầu 180°. Hãy sửa điểm trung gian.');
      }
      const normal = unit(cross(incoming,outgoing));
      const setback = radius * Math.tan(theta/2);
      const from = sub(vertex,scale(incoming,setback));
      const to = add(vertex,scale(outgoing,setback));
      return {incoming,normal,theta,setback,from,to,length:radius*theta,
        center:add(from,scale(cross(normal,incoming),radius))};
    });
    let distance = 0;
    const segments = [];
    const path = [a];
    directions.forEach((direction,i) => {
      const previous = bends[i-1];
      const bend = bends[i];
      const from = previous?.to ?? a;
      const to = bend?.from ?? b;
      const length = norm(vectors[i]) - (previous?.setback ?? 0) - (bend?.setback ?? 0);
      if (length < -epsilon || (bends.length && length + epsilon < minimum)) {
        throw Error('Đoạn thẳng ' + (i+1) + ' thiếu chỗ cho CLR hoặc chiều dài kẹp tối thiểu.');
      }
      const horizontal = Math.hypot(direction[0],direction[1]);
      segments.push({kind:'straight',from,to,at:distance,length:Math.max(0,length),
        slope:Math.atan2(direction[2],horizontal)/radians,
        grade:horizontal < epsilon ? null : 100*direction[2]/horizontal});
      distance += Math.max(0,length);
      path.push(to);
      if (!bend) return;
      const reference = Math.abs(dot(direction,[0,0,1])) < 0.999999 ? [0,0,1] : [0,1,0];
      const zero = previous?.normal ?? unit(cross(direction, reference));
      const roll = signedAngle(zero,bend.normal,direction)/radians;
      segments.push({...bend,kind:'bend',at:distance,angle:bend.theta/radians,roll});
      const radial = sub(bend.from,bend.center);
      const tangent = cross(bend.normal,radial);
      for (let step=1; step<=24; step++) {
        const t = bend.theta * step / 24;
        path.push(add(bend.center,add(scale(radial,Math.cos(t)),scale(tangent,Math.sin(t)))));
      }
      distance += bend.length;
    });
    return {mode,segments,bends:bends.length,length:distance,path,points};
  }

  return {calculate,measureOffset};
})();
if (typeof module !== 'undefined') module.exports = Geometry;
