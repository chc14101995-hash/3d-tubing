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

  function calculateDirected({delta, vectors, angles, fixed, radius, minimum = 0}) {
    if (![delta, ...vectors].every(v => v.length === 3 && v.every(Number.isFinite)) ||
        norm(delta) < epsilon || !(radius > 0) || !Number.isFinite(radius) ||
        !(minimum >= 0) || !Number.isFinite(minimum) || vectors.length !== angles.length + 1 ||
        fixed.length !== vectors.length || !angles.every(Number.isFinite)) {
      throw Error('Kiểm tra ΔX/Y/Z, hướng từng đoạn, góc và bán kính khuôn.');
    }
    const directions = vectors.map(unit);
    const setbacks = angles.map((requested, i) => {
      const actual = angle(directions[i], directions[i + 1]) / radians;
      if (actual < 1e-5 || actual > 179.99999) {
        throw Error('Góc ' + (i + 1) + ': hai đoạn đang thẳng hàng hoặc quay đầu 180°. Hãy đổi hướng.');
      }
      if (Math.abs(requested - actual) > 0.005) {
        throw Error('Góc ' + (i + 1) + ': hai hướng tạo góc ' + Number(actual.toFixed(3)) +
          '°, khác góc đã nhập. Hãy sửa góc hoặc hướng. Với 45°, chọn một đoạn chéo.');
      }
      return radius * Math.tan(actual * radians / 2);
    });
    const lower = directions.map((_, i) => Math.max(1e-5,
      (setbacks[i - 1] ?? 0) + (setbacks[i] ?? 0) + (angles.length ? minimum : 0)));
    const adjustable = [];
    const legs = fixed.map((length, i) => {
      if (length == null) { adjustable.push(i); return lower[i]; }
      if (!Number.isFinite(length) || length < lower[i] - epsilon) {
        throw Error('Đoạn ' + (i + 1) + ' quá ngắn cho khuôn hoặc chiều dài kẹp đã nhập.');
      }
      return length;
    });

    const sum = () => legs.reduce((point, length, i) => add(point, scale(directions[i], length)), [0, 0, 0]);
    const residual = sub(delta, sum());
    if (norm(residual) > 1e-7) {
      // In R³ a shortest nonnegative solution has a basis of at most three directions.
      // Average tied minima to distribute length across repeated free directions.
      let best = Infinity;
      let count = 0;
      let totals = legs.map(() => 0);
      function consider(indices) {
        const [a, b, c] = indices.map(i => directions[i]);
        let amounts;
        if (!b) amounts = [dot(a, residual)];
        else if (!c) {
          const k = dot(a, b);
          const d = 1 - k*k;
          if (d < epsilon) return;
          amounts = [(dot(a, residual) - k*dot(b, residual))/d,
            (dot(b, residual) - k*dot(a, residual))/d];
        } else {
          const d = dot(a, cross(b, c));
          if (Math.abs(d) < epsilon) return;
          amounts = [dot(residual, cross(b, c))/d, dot(residual, cross(c, a))/d,
            dot(residual, cross(a, b))/d];
        }
        if (amounts.some(n => n < -1e-7)) return;
        amounts = amounts.map(n => Math.max(0, n));
        const rebuilt = indices.reduce((point, index, i) => add(point, scale(directions[index], amounts[i])), [0,0,0]);
        if (norm(sub(residual, rebuilt)) > 1e-6) return;
        const cost = amounts.reduce((s,n) => s+n, 0);
        if (cost < best - 1e-6) { best = cost; count = 0; totals = legs.map(() => 0); }
        if (cost > best + 1e-6) return;
        count++;
        indices.forEach((index,i) => { totals[index] += amounts[i]; });
      }
      adjustable.forEach((i, first) => {
        consider([i]);
        adjustable.slice(first + 1).forEach((j, second) => {
          consider([i,j]);
          adjustable.slice(first + second + 2).forEach(k => consider([i,j,k]));
        });
      });
      if (!count) {
        throw Error('Không thể tới B theo các hướng và kích thước đã nhập. Kiểm tra dấu Δ, kích thước khóa và chỗ cho khuôn.');
      }
      adjustable.forEach(i => { legs[i] += totals[i] / count; });
    }
    const points = [[0,0,0]];
    directions.forEach((direction,i) => { points.push(add(points.at(-1), scale(direction, legs[i]))); });
    if (norm(sub(points.at(-1), delta)) > 1e-5) throw Error('Tuyến tính được chưa khớp tọa độ B.');
    const result = calculate({a:points[0], b:points.at(-1), start:directions[0], end:directions.at(-1),
      waypoints:points.slice(1,-1), radius, minimum, offsetAngle:45});
    return {...result, legs, directions};
  }

  function calculateTwoBends({delta, start, end, angles, first = null, last = null, radius, minimum = 0}) {
    if (![delta, start, end].every(v => v.length === 3 && v.every(Number.isFinite)) ||
        ![first, last].every(n => n == null || Number.isFinite(n) && n > 0)) {
      throw Error('Nhập đủ ba độ lệch và chiều dài đầu ống lớn hơn 0 nếu muốn giữ cố định.');
    }
    const a = unit(start);
    const b = unit(end);
    const fit = (middle, bends) => calculateDirected({
      delta, vectors:[a,middle,b], angles:bends, fixed:[first,null,last], radius, minimum
    });
    if (angles == null && first != null && last != null) {
      const middle = unit(sub(sub(delta, scale(a,first)), scale(b,last)));
      return fit(middle, [angle(a,middle)/radians,angle(middle,b)/radians]);
    }
    const attempts = angles == null ? [[45,45],[30,60],[60,30],[90,90],[30,30],[60,60]] : [angles];
    const normal = cross(a,b);
    for (const pair of attempts) {
      if (pair.length !== 2 || pair.some(n => !Number.isFinite(n) || n <= 0 || n >= 180)) {
        throw Error('Mỗi góc uốn phải lớn hơn 0° và nhỏ hơn 180°.');
      }
      const [cosFirst,cosLast] = pair.map(n => Math.cos(n*radians));
      let candidates = [];
      if (norm(normal) < epsilon) {
        // For parallel ends, the measured lateral displacement fixes the direction of offset.
        const lateral = sub(delta,scale(a,dot(delta,a)));
        if (Math.abs(cosLast-dot(a,b)*cosFirst) > 1e-7 || norm(lateral) < epsilon) continue;
        candidates = [add(scale(a,cosFirst),scale(unit(lateral),Math.sin(pair[0]*radians)))];
      } else {
        // Intersect the two angle planes with the unit sphere for the possible middle directions.
        const lateral = unit(cross(normal,a));
        const beta = (cosLast-dot(a,b)*cosFirst)/dot(lateral,b);
        const heightSquared = 1-cosFirst*cosFirst-beta*beta;
        if (heightSquared < -1e-8) continue;
        const inPlane = add(scale(a,cosFirst),scale(lateral,beta));
        const height = Math.sqrt(Math.max(0,heightSquared));
        const n = unit(normal);
        candidates = height < epsilon ? [inPlane] :
          [add(inPlane,scale(n,height)),sub(inPlane,scale(n,height))];
      }
      let best = null;
      for (const middle of candidates) {
        try {
          const result = fit(middle,pair);
          if (!best || result.length < best.length) best = result;
        } catch {
          // A direction can fit both angles but fail to reach B or leave room for the bends.
        }
      }
      if (best) return best;
    }
    throw Error('Hai góc, độ lệch và chiều dài đã giữ chưa tạo được tuyến tới B.');
  }

  return {calculate,measureOffset,calculateDirected,calculateTwoBends};
})();
if (typeof module !== 'undefined') module.exports = Geometry;
