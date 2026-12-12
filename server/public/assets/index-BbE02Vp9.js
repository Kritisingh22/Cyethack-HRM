const __vite__mapDeps = (
  i,
  m = __vite__mapDeps,
  d = m.f ||
    (m.f = [
      "assets/Dashboard-DsyxA2IP.js",
      "assets/vendor-K3-6OS11.js",
      "assets/CheckInCard-D2UZKXwX.js",
      "assets/Funnel-DTULP7ip.js",
      "assets/EmployeesPage-1CSQe3Ud.js",
      "assets/ResourceView-D75eItGL.js",
      "assets/useDrill-q48pm-EN.js",
      "assets/employees-D3Y41ClY.js",
      "assets/designations-CbLVcPV3.js",
      "assets/AttendancePage-BTUn-HHk.js",
      "assets/LeavePage-CFTqHLdC.js",
      "assets/PayrollPage-BuUKhigp.js",
      "assets/RecruitmentPage-B1TKqRdo.js",
      "assets/index-DzFkjs6A.js",
      "assets/PerformancePage-C47IEo7a.js",
      "assets/ProjectsPage-92gHx5y6.js",
      "assets/DocumentsPage-CwJh_-sJ.js",
      "assets/documents-Bz97VR0P.js",
      "assets/ReportsPage-C0oYgzlu.js",
      "assets/AnalyticsPage-CsT_uPjq.js",
      "assets/SettingsPage-COhWk3cL.js",
      "assets/ProfilePage-CaOS8QWl.js",
      "assets/NoticeBoardPage-BiNkopSn.js",
      "assets/HelpdeskPage-DZwmRvqp.js",
      "assets/LeaveApprovalsPage-ByfbsZ3Y.js",
      "assets/OrgChartPage-CiSKcWZ2.js",
      "assets/OffboardingPage-Cf3QO-SE.js",
      "assets/TransferTicketsPage-BGdWkRD3.js",
      "assets/transferTickets-BQlUd5EV.js",
      "assets/HrTransferTicketsPage-Bwt2uite.js",
      "assets/EmployeeTransferStatusPage-76SNlB1U.js",
      "assets/TransferTicketDetailPage-C8OC9L-i.js",
      "assets/TeamTaskCalendarPage-CqbNsgPF.js",
      "assets/TodoPage-Dm0ICGH6.js",
      "assets/EmployeeProfilePage-pMGcGwQk.js",
    ]),
) => i.map((i) => d[i]);
var Lr = Object.defineProperty;
var $r = (e, t, a) =>
  t in e
    ? Lr(e, t, { enumerable: !0, configurable: !0, writable: !0, value: a })
    : (e[t] = a);
var gt = (e, t, a) => $r(e, typeof t != "symbol" ? t + "" : t, a);
import {
  r as c,
  a as Yr,
  N as Br,
  u as nt,
  R as Fr,
  b as Mt,
  O as Da,
  c as Xe,
  L as Ma,
  d as Gr,
  e as fe,
  H as Jr,
} from "./vendor-K3-6OS11.js";
(function () {
  const t = document.createElement("link").relList;
  if (t && t.supports && t.supports("modulepreload")) return;
  for (const n of document.querySelectorAll('link[rel="modulepreload"]')) r(n);
  new MutationObserver((n) => {
    for (const i of n)
      if (i.type === "childList")
        for (const l of i.addedNodes)
          l.tagName === "LINK" && l.rel === "modulepreload" && r(l);
  }).observe(document, { childList: !0, subtree: !0 });
  function a(n) {
    const i = {};
    return (
      n.integrity && (i.integrity = n.integrity),
      n.referrerPolicy && (i.referrerPolicy = n.referrerPolicy),
      n.crossOrigin === "use-credentials"
        ? (i.credentials = "include")
        : n.crossOrigin === "anonymous"
          ? (i.credentials = "omit")
          : (i.credentials = "same-origin"),
      i
    );
  }
  function r(n) {
    if (n.ep) return;
    n.ep = !0;
    const i = a(n);
    fetch(n.href, i);
  }
})();
var Ua = { exports: {} },
  xt = {};
/**
 * @license React
 * react-jsx-dev-runtime.development.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ (function () {
  var e = c,
    t = Symbol.for("react.element"),
    a = Symbol.for("react.portal"),
    r = Symbol.for("react.fragment"),
    n = Symbol.for("react.strict_mode"),
    i = Symbol.for("react.profiler"),
    l = Symbol.for("react.provider"),
    u = Symbol.for("react.context"),
    d = Symbol.for("react.forward_ref"),
    m = Symbol.for("react.suspense"),
    b = Symbol.for("react.suspense_list"),
    y = Symbol.for("react.memo"),
    N = Symbol.for("react.lazy"),
    P = Symbol.for("react.offscreen"),
    T = Symbol.iterator,
    v = "@@iterator";
  function E(o) {
    if (o === null || typeof o != "object") return null;
    var p = (T && o[T]) || o[v];
    return typeof p == "function" ? p : null;
  }
  var h = e.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  function g(o) {
    {
      for (
        var p = arguments.length, f = new Array(p > 1 ? p - 1 : 0), w = 1;
        w < p;
        w++
      )
        f[w - 1] = arguments[w];
      C("error", o, f);
    }
  }
  function C(o, p, f) {
    {
      var w = h.ReactDebugCurrentFrame,
        A = w.getStackAddendum();
      A !== "" && ((p += "%s"), (f = f.concat([A])));
      var H = f.map(function (M) {
        return String(M);
      });
      (H.unshift("Warning: " + p),
        Function.prototype.apply.call(console[o], console, H));
    }
  }
  var D = !1,
    z = !1,
    te = !1,
    S = !1,
    _ = !1,
    Z;
  Z = Symbol.for("react.module.reference");
  function k(o) {
    return !!(
      typeof o == "string" ||
      typeof o == "function" ||
      o === r ||
      o === i ||
      _ ||
      o === n ||
      o === m ||
      o === b ||
      S ||
      o === P ||
      D ||
      z ||
      te ||
      (typeof o == "object" &&
        o !== null &&
        (o.$$typeof === N ||
          o.$$typeof === y ||
          o.$$typeof === l ||
          o.$$typeof === u ||
          o.$$typeof === d ||
          o.$$typeof === Z ||
          o.getModuleId !== void 0))
    );
  }
  function $(o, p, f) {
    var w = o.displayName;
    if (w) return w;
    var A = p.displayName || p.name || "";
    return A !== "" ? f + "(" + A + ")" : f;
  }
  function X(o) {
    return o.displayName || "Context";
  }
  function U(o) {
    if (o == null) return null;
    if (
      (typeof o.tag == "number" &&
        g(
          "Received an unexpected object in getComponentNameFromType(). This is likely a bug in React. Please file an issue.",
        ),
      typeof o == "function")
    )
      return o.displayName || o.name || null;
    if (typeof o == "string") return o;
    switch (o) {
      case r:
        return "Fragment";
      case a:
        return "Portal";
      case i:
        return "Profiler";
      case n:
        return "StrictMode";
      case m:
        return "Suspense";
      case b:
        return "SuspenseList";
    }
    if (typeof o == "object")
      switch (o.$$typeof) {
        case u:
          var p = o;
          return X(p) + ".Consumer";
        case l:
          var f = o;
          return X(f._context) + ".Provider";
        case d:
          return $(o, o.render, "ForwardRef");
        case y:
          var w = o.displayName || null;
          return w !== null ? w : U(o.type) || "Memo";
        case N: {
          var A = o,
            H = A._payload,
            M = A._init;
          try {
            return U(M(H));
          } catch {
            return null;
          }
        }
      }
    return null;
  }
  var j = Object.assign,
    le = 0,
    Yt,
    Bt,
    Ft,
    Gt,
    Jt,
    Kt,
    qt;
  function zt() {}
  zt.__reactDisabledLog = !0;
  function fr() {
    {
      if (le === 0) {
        ((Yt = console.log),
          (Bt = console.info),
          (Ft = console.warn),
          (Gt = console.error),
          (Jt = console.group),
          (Kt = console.groupCollapsed),
          (qt = console.groupEnd));
        var o = { configurable: !0, enumerable: !0, value: zt, writable: !0 };
        Object.defineProperties(console, {
          info: o,
          log: o,
          warn: o,
          error: o,
          group: o,
          groupCollapsed: o,
          groupEnd: o,
        });
      }
      le++;
    }
  }
  function yr() {
    {
      if ((le--, le === 0)) {
        var o = { configurable: !0, enumerable: !0, writable: !0 };
        Object.defineProperties(console, {
          log: j({}, o, { value: Yt }),
          info: j({}, o, { value: Bt }),
          warn: j({}, o, { value: Ft }),
          error: j({}, o, { value: Gt }),
          group: j({}, o, { value: Jt }),
          groupCollapsed: j({}, o, { value: Kt }),
          groupEnd: j({}, o, { value: qt }),
        });
      }
      le < 0 &&
        g(
          "disabledDepth fell below zero. This is a bug in React. Please file an issue.",
        );
    }
  }
  var lt = h.ReactCurrentDispatcher,
    ct;
  function Be(o, p, f) {
    {
      if (ct === void 0)
        try {
          throw Error();
        } catch (A) {
          var w = A.stack.trim().match(/\n( *(at )?)/);
          ct = (w && w[1]) || "";
        }
      return (
        `
` +
        ct +
        o
      );
    }
  }
  var ut = !1,
    Fe;
  {
    var gr = typeof WeakMap == "function" ? WeakMap : Map;
    Fe = new gr();
  }
  function Wt(o, p) {
    if (!o || ut) return "";
    {
      var f = Fe.get(o);
      if (f !== void 0) return f;
    }
    var w;
    ut = !0;
    var A = Error.prepareStackTrace;
    Error.prepareStackTrace = void 0;
    var H;
    ((H = lt.current), (lt.current = null), fr());
    try {
      if (p) {
        var M = function () {
          throw Error();
        };
        if (
          (Object.defineProperty(M.prototype, "props", {
            set: function () {
              throw Error();
            },
          }),
          typeof Reflect == "object" && Reflect.construct)
        ) {
          try {
            Reflect.construct(M, []);
          } catch (W) {
            w = W;
          }
          Reflect.construct(o, [], M);
        } else {
          try {
            M.call();
          } catch (W) {
            w = W;
          }
          o.call(M.prototype);
        }
      } else {
        try {
          throw Error();
        } catch (W) {
          w = W;
        }
        o();
      }
    } catch (W) {
      if (W && w && typeof W.stack == "string") {
        for (
          var R = W.stack.split(`
`),
            q = w.stack.split(`
`),
            Y = R.length - 1,
            F = q.length - 1;
          Y >= 1 && F >= 0 && R[Y] !== q[F];
        )
          F--;
        for (; Y >= 1 && F >= 0; Y--, F--)
          if (R[Y] !== q[F]) {
            if (Y !== 1 || F !== 1)
              do
                if ((Y--, F--, F < 0 || R[Y] !== q[F])) {
                  var ee =
                    `
` + R[Y].replace(" at new ", " at ");
                  return (
                    o.displayName &&
                      ee.includes("<anonymous>") &&
                      (ee = ee.replace("<anonymous>", o.displayName)),
                    typeof o == "function" && Fe.set(o, ee),
                    ee
                  );
                }
              while (Y >= 1 && F >= 0);
            break;
          }
      }
    } finally {
      ((ut = !1), (lt.current = H), yr(), (Error.prepareStackTrace = A));
    }
    var ke = o ? o.displayName || o.name : "",
      he = ke ? Be(ke) : "";
    return (typeof o == "function" && Fe.set(o, he), he);
  }
  function br(o, p, f) {
    return Wt(o, !1);
  }
  function vr(o) {
    var p = o.prototype;
    return !!(p && p.isReactComponent);
  }
  function Ge(o, p, f) {
    if (o == null) return "";
    if (typeof o == "function") return Wt(o, vr(o));
    if (typeof o == "string") return Be(o);
    switch (o) {
      case m:
        return Be("Suspense");
      case b:
        return Be("SuspenseList");
    }
    if (typeof o == "object")
      switch (o.$$typeof) {
        case d:
          return br(o.render);
        case y:
          return Ge(o.type, p, f);
        case N: {
          var w = o,
            A = w._payload,
            H = w._init;
          try {
            return Ge(H(A), p, f);
          } catch {}
        }
      }
    return "";
  }
  var Re = Object.prototype.hasOwnProperty,
    Zt = {},
    Qt = h.ReactDebugCurrentFrame;
  function Je(o) {
    if (o) {
      var p = o._owner,
        f = Ge(o.type, o._source, p ? p.type : null);
      Qt.setExtraStackFrame(f);
    } else Qt.setExtraStackFrame(null);
  }
  function Nr(o, p, f, w, A) {
    {
      var H = Function.call.bind(Re);
      for (var M in o)
        if (H(o, M)) {
          var R = void 0;
          try {
            if (typeof o[M] != "function") {
              var q = Error(
                (w || "React class") +
                  ": " +
                  f +
                  " type `" +
                  M +
                  "` is invalid; it must be a function, usually from the `prop-types` package, but received `" +
                  typeof o[M] +
                  "`.This often happens because of typos such as `PropTypes.function` instead of `PropTypes.func`.",
              );
              throw ((q.name = "Invariant Violation"), q);
            }
            R = o[M](
              p,
              M,
              w,
              f,
              null,
              "SECRET_DO_NOT_PASS_THIS_OR_YOU_WILL_BE_FIRED",
            );
          } catch (Y) {
            R = Y;
          }
          (R &&
            !(R instanceof Error) &&
            (Je(A),
            g(
              "%s: type specification of %s `%s` is invalid; the type checker function must return `null` or an `Error` but returned a %s. You may have forgotten to pass an argument to the type checker creator (arrayOf, instanceOf, objectOf, oneOf, oneOfType, and shape all require an argument).",
              w || "React class",
              f,
              M,
              typeof R,
            ),
            Je(null)),
            R instanceof Error &&
              !(R.message in Zt) &&
              ((Zt[R.message] = !0),
              Je(A),
              g("Failed %s type: %s", f, R.message),
              Je(null)));
        }
    }
  }
  var Cr = Array.isArray;
  function dt(o) {
    return Cr(o);
  }
  function kr(o) {
    {
      var p = typeof Symbol == "function" && Symbol.toStringTag,
        f = (p && o[Symbol.toStringTag]) || o.constructor.name || "Object";
      return f;
    }
  }
  function xr(o) {
    try {
      return (Xt(o), !1);
    } catch {
      return !0;
    }
  }
  function Xt(o) {
    return "" + o;
  }
  function ea(o) {
    if (xr(o))
      return (
        g(
          "The provided key is an unsupported type %s. This value must be coerced to a string before before using it here.",
          kr(o),
        ),
        Xt(o)
      );
  }
  var De = h.ReactCurrentOwner,
    Pr = { key: !0, ref: !0, __self: !0, __source: !0 },
    ta,
    aa,
    mt;
  mt = {};
  function wr(o) {
    if (Re.call(o, "ref")) {
      var p = Object.getOwnPropertyDescriptor(o, "ref").get;
      if (p && p.isReactWarning) return !1;
    }
    return o.ref !== void 0;
  }
  function Er(o) {
    if (Re.call(o, "key")) {
      var p = Object.getOwnPropertyDescriptor(o, "key").get;
      if (p && p.isReactWarning) return !1;
    }
    return o.key !== void 0;
  }
  function Sr(o, p) {
    if (
      typeof o.ref == "string" &&
      De.current &&
      p &&
      De.current.stateNode !== p
    ) {
      var f = U(De.current.type);
      mt[f] ||
        (g(
          'Component "%s" contains the string ref "%s". Support for string refs will be removed in a future major release. This case cannot be automatically converted to an arrow function. We ask you to manually fix this case by using useRef() or createRef() instead. Learn more about using refs safely here: https://reactjs.org/link/strict-mode-string-ref',
          U(De.current.type),
          o.ref,
        ),
        (mt[f] = !0));
    }
  }
  function Rr(o, p) {
    {
      var f = function () {
        ta ||
          ((ta = !0),
          g(
            "%s: `key` is not a prop. Trying to access it will result in `undefined` being returned. If you need to access the same value within the child component, you should pass it as a different prop. (https://reactjs.org/link/special-props)",
            p,
          ));
      };
      ((f.isReactWarning = !0),
        Object.defineProperty(o, "key", { get: f, configurable: !0 }));
    }
  }
  function Dr(o, p) {
    {
      var f = function () {
        aa ||
          ((aa = !0),
          g(
            "%s: `ref` is not a prop. Trying to access it will result in `undefined` being returned. If you need to access the same value within the child component, you should pass it as a different prop. (https://reactjs.org/link/special-props)",
            p,
          ));
      };
      ((f.isReactWarning = !0),
        Object.defineProperty(o, "ref", { get: f, configurable: !0 }));
    }
  }
  var Mr = function (o, p, f, w, A, H, M) {
    var R = { $$typeof: t, type: o, key: p, ref: f, props: M, _owner: H };
    return (
      (R._store = {}),
      Object.defineProperty(R._store, "validated", {
        configurable: !1,
        enumerable: !1,
        writable: !0,
        value: !1,
      }),
      Object.defineProperty(R, "_self", {
        configurable: !1,
        enumerable: !1,
        writable: !1,
        value: w,
      }),
      Object.defineProperty(R, "_source", {
        configurable: !1,
        enumerable: !1,
        writable: !1,
        value: A,
      }),
      Object.freeze && (Object.freeze(R.props), Object.freeze(R)),
      R
    );
  };
  function Ur(o, p, f, w, A) {
    {
      var H,
        M = {},
        R = null,
        q = null;
      (f !== void 0 && (ea(f), (R = "" + f)),
        Er(p) && (ea(p.key), (R = "" + p.key)),
        wr(p) && ((q = p.ref), Sr(p, A)));
      for (H in p) Re.call(p, H) && !Pr.hasOwnProperty(H) && (M[H] = p[H]);
      if (o && o.defaultProps) {
        var Y = o.defaultProps;
        for (H in Y) M[H] === void 0 && (M[H] = Y[H]);
      }
      if (R || q) {
        var F =
          typeof o == "function" ? o.displayName || o.name || "Unknown" : o;
        (R && Rr(M, F), q && Dr(M, F));
      }
      return Mr(o, R, q, A, w, De.current, M);
    }
  }
  var pt = h.ReactCurrentOwner,
    ra = h.ReactDebugCurrentFrame;
  function Ce(o) {
    if (o) {
      var p = o._owner,
        f = Ge(o.type, o._source, p ? p.type : null);
      ra.setExtraStackFrame(f);
    } else ra.setExtraStackFrame(null);
  }
  var ht;
  ht = !1;
  function ft(o) {
    return typeof o == "object" && o !== null && o.$$typeof === t;
  }
  function sa() {
    {
      if (pt.current) {
        var o = U(pt.current.type);
        if (o)
          return (
            `

Check the render method of \`` +
            o +
            "`."
          );
      }
      return "";
    }
  }
  function Tr(o) {
    {
      if (o !== void 0) {
        var p = o.fileName.replace(/^.*[\\\/]/, ""),
          f = o.lineNumber;
        return (
          `

Check your code at ` +
          p +
          ":" +
          f +
          "."
        );
      }
      return "";
    }
  }
  var na = {};
  function _r(o) {
    {
      var p = sa();
      if (!p) {
        var f = typeof o == "string" ? o : o.displayName || o.name;
        f &&
          (p =
            `

Check the top-level render call using <` +
            f +
            ">.");
      }
      return p;
    }
  }
  function ia(o, p) {
    {
      if (!o._store || o._store.validated || o.key != null) return;
      o._store.validated = !0;
      var f = _r(p);
      if (na[f]) return;
      na[f] = !0;
      var w = "";
      (o &&
        o._owner &&
        o._owner !== pt.current &&
        (w = " It was passed a child from " + U(o._owner.type) + "."),
        Ce(o),
        g(
          'Each child in a list should have a unique "key" prop.%s%s See https://reactjs.org/link/warning-keys for more information.',
          f,
          w,
        ),
        Ce(null));
    }
  }
  function oa(o, p) {
    {
      if (typeof o != "object") return;
      if (dt(o))
        for (var f = 0; f < o.length; f++) {
          var w = o[f];
          ft(w) && ia(w, p);
        }
      else if (ft(o)) o._store && (o._store.validated = !0);
      else if (o) {
        var A = E(o);
        if (typeof A == "function" && A !== o.entries)
          for (var H = A.call(o), M; !(M = H.next()).done; )
            ft(M.value) && ia(M.value, p);
      }
    }
  }
  function Ar(o) {
    {
      var p = o.type;
      if (p == null || typeof p == "string") return;
      var f;
      if (typeof p == "function") f = p.propTypes;
      else if (typeof p == "object" && (p.$$typeof === d || p.$$typeof === y))
        f = p.propTypes;
      else return;
      if (f) {
        var w = U(p);
        Nr(f, o.props, "prop", w, o);
      } else if (p.PropTypes !== void 0 && !ht) {
        ht = !0;
        var A = U(p);
        g(
          "Component %s declared `PropTypes` instead of `propTypes`. Did you misspell the property assignment?",
          A || "Unknown",
        );
      }
      typeof p.getDefaultProps == "function" &&
        !p.getDefaultProps.isReactClassApproved &&
        g(
          "getDefaultProps is only used on classic React.createClass definitions. Use a static property named `defaultProps` instead.",
        );
    }
  }
  function jr(o) {
    {
      for (var p = Object.keys(o.props), f = 0; f < p.length; f++) {
        var w = p[f];
        if (w !== "children" && w !== "key") {
          (Ce(o),
            g(
              "Invalid prop `%s` supplied to `React.Fragment`. React.Fragment can only have `key` and `children` props.",
              w,
            ),
            Ce(null));
          break;
        }
      }
      o.ref !== null &&
        (Ce(o),
        g("Invalid attribute `ref` supplied to `React.Fragment`."),
        Ce(null));
    }
  }
  var la = {};
  function Hr(o, p, f, w, A, H) {
    {
      var M = k(o);
      if (!M) {
        var R = "";
        (o === void 0 ||
          (typeof o == "object" &&
            o !== null &&
            Object.keys(o).length === 0)) &&
          (R +=
            " You likely forgot to export your component from the file it's defined in, or you might have mixed up default and named imports.");
        var q = Tr(A);
        q ? (R += q) : (R += sa());
        var Y;
        (o === null
          ? (Y = "null")
          : dt(o)
            ? (Y = "array")
            : o !== void 0 && o.$$typeof === t
              ? ((Y = "<" + (U(o.type) || "Unknown") + " />"),
                (R =
                  " Did you accidentally export a JSX literal instead of a component?"))
              : (Y = typeof o),
          g(
            "React.jsx: type is invalid -- expected a string (for built-in components) or a class/function (for composite components) but got: %s.%s",
            Y,
            R,
          ));
      }
      var F = Ur(o, p, f, A, H);
      if (F == null) return F;
      if (M) {
        var ee = p.children;
        if (ee !== void 0)
          if (w)
            if (dt(ee)) {
              for (var ke = 0; ke < ee.length; ke++) oa(ee[ke], o);
              Object.freeze && Object.freeze(ee);
            } else
              g(
                "React.jsx: Static children should always be an array. You are likely explicitly calling React.jsxs or React.jsxDEV. Use the Babel transform instead.",
              );
          else oa(ee, o);
      }
      if (Re.call(p, "key")) {
        var he = U(o),
          W = Object.keys(p).filter(function (Or) {
            return Or !== "key";
          }),
          yt =
            W.length > 0
              ? "{key: someKey, " + W.join(": ..., ") + ": ...}"
              : "{key: someKey}";
        if (!la[he + yt]) {
          var Vr = W.length > 0 ? "{" + W.join(": ..., ") + ": ...}" : "{}";
          (g(
            `A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />`,
            yt,
            he,
            Vr,
            he,
          ),
            (la[he + yt] = !0));
        }
      }
      return (o === r ? jr(F) : Ar(F), F);
    }
  }
  var Ir = Hr;
  ((xt.Fragment = r), (xt.jsxDEV = Ir));
})();
Ua.exports = xt;
var s = Ua.exports,
  Ta,
  ca = Yr;
{
  var ua = ca.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  Ta = function (e, t) {
    ua.usingClientEntryPoint = !0;
    try {
      return ca.createRoot(e, t);
    } finally {
      ua.usingClientEntryPoint = !1;
    }
  };
}
let Te = 0,
  Pt = [],
  _e = null;
function da(e) {
  _e = e;
}
function Kr() {
  Te += 1;
}
function ma(e) {
  if (((Te = Math.max(0, Te - 1)), Te > 0)) return;
  const t = Pt;
  Pt = [];
  const a = _e;
  e && a && t.forEach((r) => a(r));
}
function qr(e, t = "info") {
  return Te === 0 ? !1 : (Pt.push({ message: e, kind: t }), !0);
}
function We(e, t = "info") {
  _e == null || _e({ message: e, kind: t });
}
const _a = c.createContext(null);
function zr({ children: e }) {
  const [t, a] = c.useState([]),
    r = c.useRef(0),
    n = c.useCallback((d) => {
      a((m) => m.filter((b) => b.id !== d));
    }, []),
    i = c.useCallback(
      (d, m = "info") => {
        const b = ++r.current;
        (a((y) => [...y.slice(-3), { id: b, kind: m, message: d }]),
          window.setTimeout(() => n(b), 3400));
      },
      [n],
    ),
    l = c.useCallback(
      (d, m = "info") => {
        qr(d, m) || i(d, m);
      },
      [i],
    );
  c.useEffect(
    () => (da(({ message: d, kind: m }) => i(d, m)), () => da(null)),
    [i],
  );
  const u = c.useMemo(() => ({ toasts: t, toast: l, dismiss: n }), [t, l, n]);
  return s.jsxDEV(
    _a.Provider,
    { value: u, children: e },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/context/ToastContext.tsx",
      lineNumber: 56,
      columnNumber: 10,
    },
    this,
  );
}
function Oe() {
  const e = c.useContext(_a);
  if (!e) throw new Error("useToast must be used inside <ToastProvider>");
  return e;
}
function Wr() {
  const { toasts: e, dismiss: t } = Oe();
  return e.length
    ? s.jsxDEV(
        "div",
        {
          className: "toasts",
          "aria-live": "polite",
          children: e.map((a) =>
            s.jsxDEV(
              "div",
              {
                className: `toast${a.kind === "error" ? " error" : a.kind === "success" ? " success" : ""}`,
                role: "status",
                onClick: () => t(a.id),
                children: a.message,
              },
              a.id,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Toaster.tsx",
                lineNumber: 12,
                columnNumber: 9,
              },
              this,
            ),
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Toaster.tsx",
          lineNumber: 10,
          columnNumber: 5,
        },
        this,
      )
    : null;
}
const Ut = [
  {
    label: "Main",
    items: [
      { page: "Dashboard", icon: "dashboard" },
      { page: "Employees", icon: "users" },
      { page: "Attendance", icon: "userCheck" },
      { page: "Leave", icon: "calendar" },
      { page: "Team Task Calendar", icon: "calendar" },
      { page: "Payroll", icon: "banknote" },
      { page: "Recruitment", icon: "briefcase" },
      { page: "Performance", icon: "trendingUp" },
      { page: "Projects", icon: "folderKanban" },
    ],
  },
  {
    label: "Transfers",
    items: [{ page: "Transfer Tickets", icon: "arrowRightLeft" }],
  },
  {
    label: "More",
    items: [
      { page: "Documents", icon: "fileText" },
      { page: "Reports", icon: "barChart" },
      { page: "Analytics", icon: "chartPie" },
      { page: "Settings", icon: "settings" },
      { page: "My Tasks", icon: "clipboardCheck" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { page: "My Profile", icon: "user" },
      { page: "Notice Board", icon: "megaphone" },
      { page: "Helpdesk", icon: "lifeBuoy" },
      { page: "Leave Approvals", icon: "clipboardList" },
      { page: "Org Chart", icon: "sitemap" },
      { page: "Offboarding", icon: "userMinus" },
    ],
  },
];
Object.fromEntries(Ut.flatMap((e) => e.items.map((t) => [t.page, t.icon])));
const Qo = Ut.flatMap((e) => e.items.map((t) => t.page)),
  de = {
    Dashboard: "/",
    Employees: "/employees",
    Attendance: "/attendance",
    Leave: "/leave",
    "Team Task Calendar": "/team-task-calendar",
    Payroll: "/payroll",
    Recruitment: "/recruitment",
    Performance: "/performance",
    Projects: "/projects",
    Documents: "/documents",
    Reports: "/reports",
    Analytics: "/analytics",
    Settings: "/settings",
    "My Tasks": "/my-tasks",
    "My Profile": "/profile",
    "Notice Board": "/notice-board",
    Helpdesk: "/helpdesk",
    "Leave Approvals": "/leave-approvals",
    "Org Chart": "/org-chart",
    Offboarding: "/offboarding",
    "Transfer Tickets": "/transfer-tickets",
    "Transfer Ticket Detail": "/transfer-tickets/:id",
    "My Transfer Status": "/my-transfer-status",
  },
  Zr = Object.fromEntries(Object.entries(de).map(([e, t]) => [t, e])),
  Qr = [
    "Dashboard",
    "Employees",
    "Attendance",
    "Leave",
    "Team Task Calendar",
    "Leave Approvals",
    "Projects",
    "Performance",
    "Notice Board",
    "Helpdesk",
    "Org Chart",
    "My Profile",
    "Transfer Tickets",
    "My Tasks",
    "Documents",
    "Reports",
    "Analytics",
    "Offboarding",
  ],
  Xr = [
    "Dashboard",
    "My Profile",
    "Attendance",
    "Leave",
    "Team Task Calendar",
    "Payroll",
    "Projects",
    "Documents",
    "Notice Board",
    "Helpdesk",
    "Org Chart",
    "My Transfer Status",
    "My Tasks",
  ];
function Aa(e) {
  return e === "MANAGER" ? "manager" : e === "EMPLOYEE" ? "employee" : "hr";
}
function ja(e) {
  const t = Aa(e);
  return t === "manager" ? Qr : t === "employee" ? Xr : null;
}
function es(e, t) {
  const a = ja(e);
  return a === null || a.includes(t);
}
function Ha(e) {
  return e === "SUPER_ADMIN" || e === "ADMIN" || e === "HR";
}
function ts(e) {
  return Ha(e);
}
function Xo(e) {
  return e
    ? e === "SUPER_ADMIN" || e === "ADMIN" || e === "HR" || e === "MANAGER"
    : !1;
}
const as = {
  hr: { "Transfer Tickets": "Transfer Tickets" },
  manager: {
    Employees: "My Team",
    Attendance: "Team Attendance",
    Leave: "Team Leave",
    "Transfer Tickets": "Transfer Requests",
  },
  employee: {
    Attendance: "My Attendance",
    Leave: "My Leave",
    Payroll: "My Payroll",
    Projects: "My Projects",
    "My Transfer Status": "My Transfer Status",
  },
};
function Ia(e, t) {
  return as[e][t] ?? t;
}
function rs(e, t) {
  const a = Aa(e),
    r = t && t.length ? t : ja(e),
    n = (i) => r === null || r.includes(i);
  return Ut.map((i) => ({
    label: i.label,
    items: i.items
      .filter((l) => n(l.page))
      .map((l) => ({ ...l, page: l.page, label: Ia(a, l.page) })),
  })).filter((i) => i.items.length > 0);
}
const Me = [
  {
    email: "superadmin@cyethack.com",
    password: "Super@123",
    role: "SUPER_ADMIN",
    label: "Super Admin",
  },
  {
    email: "admin@cyethack.com",
    password: "Admin@123",
    role: "ADMIN",
    label: "HR Admin",
  },
  {
    email: "jaya.sahu@cyethack.com",
    password: "Welcome@123",
    role: "HR",
    label: "HR Manager",
  },
  {
    email: "sanu@cyethack.com",
    password: "Welcome@123",
    role: "MANAGER",
    label: "Manager",
  },
  {
    email: "rohith.sai@cyethack.com",
    password: "Welcome@123",
    role: "EMPLOYEE",
    label: "Employee",
  },
];
((({ ...Me[0] }), { ...Me[1] }), { ...Me[2] }, { ...Me[3] }, { ...Me[4] });
class G extends Error {
  constructor(a, r, n) {
    super(r);
    gt(this, "status");
    gt(this, "field");
    ((this.status = a), (this.field = n));
  }
}
const ss = "cyethackHRM.db.sessions";
function ns() {
  try {
    const e = window.localStorage.getItem(ss);
    return e ? new Map(Object.entries(JSON.parse(e))) : new Map();
  } catch {
    return new Map();
  }
}
ns();
const xe = "cyethackHRM.session.remembered",
  ae = "cyethackHRM.session",
  et = "cyethackHRM.user",
  pa = "/api";
function Le(e) {
  return e === "/api" ? pa : e.startsWith("/api/") ? `${pa}${e.slice(4)}` : e;
}
let He = null;
function bt(e, t) {
  try {
    return t === "local"
      ? window.localStorage.getItem(e)
      : window.sessionStorage.getItem(e);
  } catch {
    return null;
  }
}
function ha(e) {
  try {
    const t = JSON.parse(e);
    if (!t.expiresAt) return null;
    const a = t.source === "api" ? "api" : "demo";
    return t.expiresAt < Date.now() && a === "demo"
      ? null
      : { ...t, source: a };
  } catch {
    return null;
  }
}
function se() {
  if (He) return He;
  try {
    const e = bt(ae, "session");
    if (e) {
      const t = ha(e);
      if (t) return t;
    }
  } catch {}
  try {
    if (window.localStorage.getItem(xe) === "1") {
      const e = bt(ae, "local");
      if (e) {
        const a = ha(e);
        if (a) return a;
      }
      const t = bt(et, "local");
      if (t) {
        const { user: a } = JSON.parse(t);
        if (a)
          return {
            source: "api",
            user: a,
            accessToken: "",
            expiresAt: 1,
            issuedAt: 0,
            sessionId: "",
          };
      }
    }
  } catch {}
  return null;
}
function is(e, t) {
  const a = { ...e, source: e.source === "api" ? "api" : "demo" };
  if (((He = a), a.source === "demo")) {
    try {
      t
        ? (window.localStorage.setItem(xe, "1"),
          window.localStorage.setItem(ae, JSON.stringify(a)),
          window.sessionStorage.removeItem(ae))
        : (window.sessionStorage.setItem(ae, JSON.stringify(a)),
          window.localStorage.removeItem(ae),
          window.localStorage.removeItem(xe));
    } catch {}
    return;
  }
  try {
    t
      ? (window.localStorage.setItem(xe, "1"),
        window.localStorage.setItem(et, JSON.stringify({ user: a.user })),
        window.localStorage.removeItem(ae))
      : (window.localStorage.removeItem(xe),
        window.localStorage.removeItem(et),
        window.localStorage.removeItem(ae));
  } catch {}
}
function ge() {
  try {
    ((He = null),
      window.localStorage.removeItem(ae),
      window.localStorage.removeItem(xe),
      window.localStorage.removeItem(et),
      window.sessionStorage.removeItem(ae));
  } catch {}
}
function os(e) {
  if (((He = e), e.source !== "api"))
    try {
      window.sessionStorage.setItem(ae, JSON.stringify(e));
    } catch {}
}
function el() {
  var e;
  return ((e = se()) == null ? void 0 : e.source) === "api";
}
function Va(e, t) {
  if (typeof e == "number" && Number.isFinite(e) && e > 0) return e * 1e3;
  const a = /^(\d+)\s*([smhd])?$/i.exec(String(e ?? "").trim());
  if (!a) return t;
  const r = (a[2] || "s").toLowerCase(),
    n = r === "m" ? 6e4 : r === "h" ? 36e5 : r === "d" ? 864e5 : 1e3;
  return Number(a[1]) * n;
}
async function Tt(e) {
  let t = `Request failed (${e.status}).`,
    a;
  try {
    const r = await e.json();
    (r && typeof r.message == "string" && r.message
      ? (t = r.message)
      : r && typeof r.error == "string" && r.error && (t = r.error),
      r && typeof r.field == "string" && (a = r.field));
  } catch {}
  return new G(e.status, t, a);
}
async function re(e, t = {}) {
  let a;
  try {
    a = await fetch(Le(e), { credentials: "same-origin", ...t });
  } catch {
    throw new G(0, "The HR server is unreachable.");
  }
  if (!a.ok) throw await Tt(a);
  return a;
}
function ce(e) {
  return { Authorization: `Bearer ${e}` };
}
async function ls(e) {
  var t;
  try {
    const a = await fetch(Le("/api/sessions/me"), {
      credentials: "same-origin",
      headers: ce(e),
    });
    if (!a.ok) return "";
    const r = await a.json();
    return (t = r.session) != null && t.id ? String(r.session.id) : "";
  } catch {
    return "";
  }
}
function vt(e, t) {
  return {
    id: String(e.id),
    userId: (t == null ? void 0 : t.id) ?? "",
    employeeId: e.employeeId ?? null,
    name: (t == null ? void 0 : t.name) ?? "",
    email: (t == null ? void 0 : t.email) ?? "",
    role: e.role,
    loginAt: Date.parse(e.loginAt),
    logoutAt: e.logoutAt ? Date.parse(e.logoutAt) : null,
    durationMs: e.durationSeconds != null ? e.durationSeconds * 1e3 : null,
    status: e.status === "Active" ? "Active" : "Logged Out",
  };
}
async function cs(e, t) {
  let a;
  try {
    a = await fetch(Le("/api/auth/login"), {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: e, password: t }),
    });
  } catch {
    return null;
  }
  if (!a.ok) throw await Tt(a);
  try {
    const r = await a.json();
    if (!r.accessToken || !r.user) return null;
    const n = Date.now();
    return {
      accessToken: r.accessToken,
      sessionId: await ls(r.accessToken),
      user: r.user,
      issuedAt: n,
      expiresAt: n + Va(r.expiresIn, 15 * 60 * 1e3),
      source: "api",
    };
  } catch {
    return null;
  }
}
let Ue = null;
function tt() {
  return (
    Ue ||
    ((Ue = (async () => {
      var t;
      let e;
      try {
        e = await fetch(Le("/api/auth/refresh"), {
          method: "POST",
          credentials: "include",
        });
      } catch {
        return null;
      }
      if (!e.ok) return null;
      try {
        const a = await e.json();
        if (!a.accessToken || !a.user) return null;
        const r = Date.now(),
          n = {
            accessToken: a.accessToken,
            sessionId: ((t = se()) == null ? void 0 : t.sessionId) ?? "",
            user: a.user,
            issuedAt: r,
            expiresAt: r + Va(a.expiresIn, 15 * 60 * 1e3),
            source: "api",
          };
        return (os(n), n);
      } catch {
        return null;
      }
    })().finally(() => {
      Ue = null;
    })),
    Ue)
  );
}
const us = 45e3,
  Ze = new Map();
function ds(e, t) {
  return e === "GET" ? `${e} ${t}` : null;
}
function Oa() {
  Ze.clear();
}
function Nt(e) {
  return new Response(JSON.stringify(e), {
    status: 200,
    statusText: "OK",
    headers: { "content-type": "application/json" },
  });
}
async function ms(e, t) {
  const a = ds(t.method ?? "GET", e);
  if (!a) return re(e, t);
  const r = Date.now(),
    n = Ze.get(a);
  if (n && n.expires > r) return Nt(n.json);
  if (n != null && n.inflight) return n.inflight.then((u) => Nt(u));
  const i = (async () => (await re(e, t)).json())();
  Ze.set(a, { json: void 0, expires: 0, inflight: i });
  const l = await i;
  return (Ze.set(a, { json: l, expires: r + us, inflight: void 0 }), Nt(l));
}
async function _t(e, t = {}) {
  const a = se();
  if (!a || a.source !== "api")
    throw new G(
      401,
      "Sign in with your work account to open official documents.",
    );
  const r = Le(e),
    n = async (l) => {
      const u = new Headers(t.headers || {});
      u.set("Authorization", `Bearer ${l}`);
      let d;
      try {
        d =
          t.method && t.method !== "GET"
            ? await fetch(r, { credentials: "same-origin", ...t, headers: u })
            : await ms(r, { credentials: "same-origin", ...t, headers: u });
      } catch {
        throw new G(
          0,
          "The HR server is unreachable. Check that it is running and try again.",
        );
      }
      if (!d.ok) throw await Tt(d);
      return d;
    };
  let i = a.accessToken;
  if (!i) {
    const l = await tt();
    if (!l)
      throw (
        ge(),
        new G(401, "Your session has expired — please sign in again.")
      );
    i = l.accessToken;
  }
  try {
    return await n(i);
  } catch (l) {
    if (!(l instanceof G) || l.status !== 401) throw l;
    const u = se();
    if (
      (u == null ? void 0 : u.source) === "api" &&
      u.accessToken &&
      u.accessToken !== a.accessToken
    )
      return n(u.accessToken);
    const d = await tt();
    if (!d)
      throw (
        ge(),
        new G(401, "Your session has expired — please sign in again.")
      );
    return n(d.accessToken);
  }
}
async function ps(e) {
  return await (
    await re("/api/bootstrap", { credentials: "same-origin", headers: ce(e) })
  ).json();
}
const Pe = {
  async login(e, t, a) {
    const r = await cs(e, t);
    if (!r)
      throw new G(
        0,
        "The HR server is unreachable. Please check your connection and try again.",
      );
    return (is(r, a), r);
  },
  async me(e) {
    const t = se();
    if ((t == null ? void 0 : t.source) === "api") {
      const a = t.accessToken || e;
      try {
        return (await (await re("/api/auth/me", { headers: ce(a) })).json())
          .user;
      } catch (r) {
        if (!(r instanceof G) || r.status !== 401) throw r;
        const n = await tt();
        if (!n)
          throw (ge(), new G(401, "Session expired — please sign in again."));
        return (
          await (
            await re("/api/auth/me", { headers: ce(n.accessToken) })
          ).json()
        ).user;
      }
    }
    throw new G(401, "No valid session — please sign in again.");
  },
  async sessionActivity(e) {
    const t = se();
    if ((t == null ? void 0 : t.source) !== "api")
      throw new G(401, "No valid session — please sign in again.");
    const a = t.accessToken || e,
      [r, n, i] = await Promise.all([
        re("/api/sessions/me", { headers: ce(a) }),
        re("/api/sessions", { headers: ce(a) }).catch(() => null),
        re("/api/health").catch(() => null),
      ]),
      l = await r.json();
    if (!l.session) throw new G(404, "Session record not found.");
    const u = n ? await n.json() : {},
      d = i ? await i.json() : null,
      m = vt(l.session, t.user),
      b = (u.sessions ?? []).slice(0, 5).map((y) => vt(y, t.user));
    return {
      session: m,
      recent: b.some((y) => y.id === m.id) ? b : [m, ...b].slice(0, 5),
      serverNow: d != null && d.time ? Date.parse(d.time) : Date.now(),
    };
  },
  async recordLocation(e) {
    const t = se();
    if ((t == null ? void 0 : t.source) !== "api")
      throw new G(401, "No valid session — please sign in again.");
    return (
      await _t("/api/sessions/me/location", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: e.lat,
          longitude: e.lng,
          accuracy: e.accuracy,
        }),
      }),
      e
    );
  },
  async logout(e) {
    const t = se();
    if ((t == null ? void 0 : t.source) !== "api")
      throw new G(401, "No valid session — please sign in again.");
    const a = t.accessToken || e;
    try {
      await re("/api/auth/logout", { method: "POST", headers: ce(a) });
    } catch {}
    let r = null;
    try {
      const i = await (await re("/api/sessions/me", { headers: ce(a) })).json();
      i.session && (r = vt(i.session, t.user));
    } catch {}
    return (ge(), r);
  },
};
async function La(e, t = {}) {
  return await (await _t(e, t)).json();
}
function J(e) {
  return La(e);
}
function x(e, t, a) {
  return La(t, {
    method: e,
    headers: a !== void 0 ? { "Content-Type": "application/json" } : void 0,
    body: a !== void 0 ? JSON.stringify(a) : void 0,
  });
}
function At(e) {
  return e instanceof G
    ? e.message || `The server rejected the request (${e.status}).`
    : e instanceof Error
      ? e.message
      : "Something went wrong while talking to the HR server.";
}
async function hs(e, t, a) {
  return await (await _t(t, { method: e, body: a })).json();
}
async function ve(e) {
  try {
    return await J(e);
  } catch (t) {
    if (t instanceof G && (t.status === 403 || t.status === 404)) return null;
    throw t;
  }
}
const pe = "/api/attendance";
async function fs(e) {
  return await x("POST", `${pe}/check-in`, e);
}
async function tl(e, t) {
  return await x("POST", `${pe}/heartbeat`, { state: e, reason: t });
}
async function al(e) {
  return await x("POST", `${pe}/pause`, { reason: e });
}
async function rl(e) {
  return await x("POST", `${pe}/check-out`, e ?? {});
}
async function $a(e) {
  return await J(`${pe}/me`);
}
async function sl(e) {
  const t = e ? `?${new URLSearchParams(e).toString()}` : "";
  return await J(`${pe}${t}`);
}
async function nl() {
  return await J(`${pe}/settings`);
}
async function il(e) {
  return await x("POST", `${pe}/settings`, e);
}
function ys(e) {
  return At(e);
}
const jt = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ],
  gs = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  ol = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  bs = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  K = (e) => (e < 10 ? "0" : "") + e;
function ie(e) {
  return `${e.getFullYear()}-${K(e.getMonth() + 1)}-${K(e.getDate())}`;
}
function oe(e) {
  const [t, a, r] = e.split("-").map(Number);
  return new Date(t, (a || 1) - 1, r || 1);
}
function Ne() {
  return ie(new Date());
}
function Se(e) {
  return e.getDay() === 0 || e.getDay() === 6;
}
function ll(e) {
  return Se(oe(e));
}
function $e(e) {
  if (!e) return "—";
  const t = String(e).split("-");
  return t.length < 3
    ? String(e)
    : `${Number(t[2])} ${jt[Number(t[1]) - 1]} ${t[0]}`;
}
function Ke(e) {
  if (!e) return "—";
  const t = String(e).split("-");
  return t.length < 3 ? String(e) : `${Number(t[2])} ${jt[Number(t[1]) - 1]}`;
}
function cl(e, t) {
  return e
    ? !t || t === e
      ? Ke(e)
      : e.slice(0, 7) === t.slice(0, 7)
        ? `${Number(e.slice(8))}–${Ke(t)}`
        : `${Ke(e)} – ${Ke(t)}`
    : "—";
}
function ul(e, t) {
  return new Date(e, t + 1, 0).getDate();
}
function dl(e, t) {
  return (new Date(e, t, 1).getDay() + 6) % 7;
}
function ml(e) {
  const t = [],
    a = new Date();
  for (; t.length < e; )
    (Se(a) || t.unshift(new Date(a)), a.setDate(a.getDate() - 1));
  return t;
}
function pl(e) {
  const t = [],
    a = new Date();
  for (let r = e - 1; r >= 0; r--) {
    const n = new Date(a.getFullYear(), a.getMonth() - r, 1);
    t.push({
      y: n.getFullYear(),
      m: n.getMonth(),
      key: `${n.getFullYear()}-${K(n.getMonth() + 1)}`,
      label: jt[n.getMonth()],
    });
  }
  return t;
}
function hl(e, t) {
  return !!e && String(e).slice(0, 7) === t;
}
function fl(e) {
  const t = Date.now() - oe(e).getTime();
  return Math.round((t / (365.25 * 864e5)) * 10) / 10;
}
function ue(e) {
  let t = 2166136261;
  for (let a = 0; a < e.length; a++)
    ((t ^= e.charCodeAt(a)), (t = Math.imul(t, 16777619)));
  return (t >>> 0) / 4294967295;
}
function vs(e, t) {
  const a = oe(e);
  return (a.setDate(a.getDate() + t), ie(a));
}
function yl(e) {
  const t = oe(e);
  return vs(e, -((t.getDay() + 6) % 7));
}
function Ya() {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
function gl() {
  return Ya().toUpperCase();
}
function Ae(e) {
  return new Date(e)
    .toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    .toUpperCase();
}
function wt(e) {
  return $e(ie(new Date(e)));
}
function at(e) {
  const t = Math.max(0, Math.floor(e / 6e4));
  return `${K(Math.floor(t / 60))}h ${K(t % 60)}m`;
}
function bl(e) {
  if (!e) return "—";
  const t = new Date(e);
  if (Number.isNaN(t.getTime())) return "—";
  const a = t
    .toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    .toUpperCase();
  return `${$e(ie(t))} · ${a}`;
}
function Ns() {
  return typeof navigator < "u" && "geolocation" in navigator;
}
let we = null;
const Cs = 5 * 60 * 1e3,
  ks = 200;
function xs() {
  return !we || Date.now() - we.fetchedAt > Cs || we.point.accuracy > ks
    ? null
    : we.point;
}
function Ba(e = 8e3) {
  return Ns()
    ? new Promise((t) => {
        navigator.geolocation.getCurrentPosition(
          (a) => {
            ((we = {
              point: {
                lat: Number(a.coords.latitude.toFixed(6)),
                lng: Number(a.coords.longitude.toFixed(6)),
                accuracy: Math.round(a.coords.accuracy),
                capturedAt: new Date(a.timestamp || Date.now()).toISOString(),
              },
              fetchedAt: Date.now(),
            }),
              t({ reason: "ok", point: we.point }));
          },
          (a) => {
            const r =
              a.code === a.PERMISSION_DENIED
                ? "denied"
                : a.code === a.TIMEOUT
                  ? "timeout"
                  : "unavailable";
            t({ point: null, reason: r });
          },
          { enableHighAccuracy: !1, maximumAge: 3e5, timeout: e },
        );
      })
    : Promise.resolve({ point: null, reason: "unsupported" });
}
const vl = {
  login: "Sign-in",
  "check-in": "Check-in",
  "check-out": "Check-out",
};
function Nl(e) {
  return `${e.lat.toFixed(4)}, ${e.lng.toFixed(4)}`;
}
function Cl(e) {
  return `±${e.accuracy} m`;
}
function kl(e) {
  return `https://www.google.com/maps?q=${e.lat},${e.lng}`;
}
function xl(e) {
  const t = new Date(e);
  if (Number.isNaN(t.getTime())) return "—";
  const a = t.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${$e(e.slice(0, 10))} · ${a}`;
}
const Ps = [
    {
      id: "DEP-01",
      name: "Security Operations",
      head: "CY0321NS302",
      budget: "₹3.2 Cr",
      active: !0,
    },
    {
      id: "DEP-02",
      name: "Engineering",
      head: "CY0124NK116",
      budget: "₹2.6 Cr",
      active: !0,
    },
    {
      id: "DEP-03",
      name: "Sales & Marketing",
      head: "CY0927SR118",
      budget: "₹1.4 Cr",
      active: !0,
    },
    {
      id: "DEP-04",
      name: "Operations",
      head: "CY0521MI121",
      budget: "₹0.9 Cr",
      active: !0,
    },
    {
      id: "DEP-05",
      name: "Human Resources",
      head: "CY0125JS201",
      budget: "₹0.6 Cr",
      active: !0,
    },
  ],
  ws = [
    {
      id: "DSG-01",
      title: "SOC Analyst",
      deptId: "DEP-01",
      min: "₹5.0L",
      max: "₹9.0L",
    },
    {
      id: "DSG-02",
      title: "Security Engineer",
      deptId: "DEP-01",
      min: "₹8.0L",
      max: "₹16.0L",
    },
    {
      id: "DSG-03",
      title: "SOC Manager",
      deptId: "DEP-01",
      min: "₹14.0L",
      max: "₹24.0L",
    },
    {
      id: "DSG-04",
      title: "Frontend Developer",
      deptId: "DEP-02",
      min: "₹6.0L",
      max: "₹14.0L",
    },
    {
      id: "DSG-05",
      title: "Backend Developer",
      deptId: "DEP-02",
      min: "₹7.0L",
      max: "₹18.0L",
    },
    {
      id: "DSG-06",
      title: "Django Developer",
      deptId: "DEP-02",
      min: "₹6.5L",
      max: "₹15.0L",
    },
    {
      id: "DSG-07",
      title: "DevSecOps Engineer",
      deptId: "DEP-02",
      min: "₹12.0L",
      max: "₹22.0L",
    },
    {
      id: "DSG-08",
      title: "Engineering Lead",
      deptId: "DEP-02",
      min: "₹18.0L",
      max: "₹28.0L",
    },
    {
      id: "DSG-09",
      title: "Project Manager",
      deptId: "DEP-02",
      min: "₹16.0L",
      max: "₹26.0L",
    },
    {
      id: "DSG-10",
      title: "Sales Executive",
      deptId: "DEP-03",
      min: "₹4.0L",
      max: "₹8.0L",
    },
    {
      id: "DSG-11",
      title: "Sales Manager",
      deptId: "DEP-03",
      min: "₹13.0L",
      max: "₹22.0L",
    },
    {
      id: "DSG-12",
      title: "Operations Executive",
      deptId: "DEP-04",
      min: "₹4.0L",
      max: "₹7.5L",
    },
    {
      id: "DSG-13",
      title: "Operations Lead",
      deptId: "DEP-04",
      min: "₹11.0L",
      max: "₹18.0L",
    },
    {
      id: "DSG-14",
      title: "HR Manager",
      deptId: "DEP-05",
      min: "₹12.0L",
      max: "₹20.0L",
    },
    {
      id: "DSG-15",
      title: "HR Executive",
      deptId: "DEP-05",
      min: "₹4.5L",
      max: "₹9.0L",
    },
  ];
function B(e) {
  const t = e.name.toLowerCase().replace(/[^a-z ]/g, ""),
    a = e.email ? e.email.split("@")[0] : t.split(/\s+/).slice(0, 2).join("."),
    r = 2e4 + Math.round(ue(e.id) * 79999);
  return {
    id: e.id,
    name: e.name,
    email: e.email || `${a}@cyethack.com`,
    phone: e.phone || `+91 98110 ${r}`,
    gender: e.gender || "Male",
    dob:
      e.dob ||
      `199${Math.round(ue(e.id + "dob") * 8) + 1}-0${Math.round(ue(e.id + "m") * 8) + 1}-1${Math.round(ue(e.id + "d") * 8)}`,
    dept: e.dept,
    designation: e.designation,
    manager: e.manager,
    location: e.location || "Noida",
    employmentType: e.employmentType || "Full-time",
    joining: e.joining,
    status: e.status || "Active",
    probation: e.status === "Probation",
    experience: e.experience || "3 yrs",
    salary: e.salary,
    grade: e.grade,
    bloodGroup: e.bloodGroup || "B+",
  };
}
const Es = [
    B({
      id: "CY0125JS201",
      name: "Jaya Sahu",
      dept: "DEP-05",
      designation: "HR Manager",
      manager: null,
      joining: "2025-01-06",
      salary: 145e3,
      grade: "M2",
      email: "jaya.sahu@cyethack.com",
      phone: "+91 98110 20001",
      gender: "Female",
      dob: "1990-05-11",
      location: "Work from Home",
      experience: "9 yrs",
    }),
    B({
      id: "CY0824SD301",
      name: "Surya Dev Diwedi",
      dept: "DEP-02",
      designation: "Project Manager",
      manager: "CY0125JS201",
      joining: "2024-01-08",
      salary: 178e3,
      grade: "M2",
      email: "surya.dwivedi@cyethack.com",
      phone: "+91 98110 20301",
      gender: "Male",
      dob: "1988-09-22",
      location: "Work from Home",
      experience: "12 yrs",
    }),
    B({
      id: "CY0125SS100",
      name: "Sanu Sharma",
      dept: "DEP-05",
      designation: "HR Business Partner",
      manager: "CY0125JS201",
      joining: "2025-01-15",
      salary: 12e4,
      grade: "M1",
      email: "sanu.sharma@cyethack.com",
      phone: "+91 98110 20100",
      gender: "Male",
      dob: "1989-07-15",
      location: "Work from Home",
      experience: "10 yrs",
    }),
    B({
      id: "CY0525RS109",
      name: "Gangarapu Rohith Sai Ganesh",
      dept: "DEP-02",
      designation: "Django Developer",
      manager: "CY0824SD301",
      joining: "2025-11-05",
      salary: 98e3,
      grade: "E3",
      email: "rohith.sai@cyethack.com",
      phone: "+91 98110 20109",
      gender: "Male",
      dob: "1994-01-30",
      location: "Client site",
      experience: "4 yrs",
      bloodGroup: "B+",
    }),
    B({
      id: "CY0226AR110",
      name: "Athul Rajagopalan P",
      dept: "DEP-02",
      designation: "Django Developer",
      manager: "CY0824SD301",
      joining: "2026-02-02",
      salary: 86e3,
      grade: "E2",
      email: "athul.raja@cyethack.com",
      phone: "+91 98110 20110",
      gender: "Male",
      dob: "1995-06-18",
      location: "Client site",
      experience: "3 yrs",
    }),
    B({
      id: "CY0626AD111",
      name: "Aman Dange",
      dept: "DEP-02",
      designation: "Django Developer",
      manager: "CY0824SD301",
      joining: "2026-01-06",
      salary: 78e3,
      grade: "E1",
      email: "aman.dange@cyethack.com",
      phone: "+91 98110 20111",
      gender: "Male",
      dob: "1997-04-09",
      location: "Client site",
      experience: "2 yrs",
      bloodGroup: "A+",
    }),
    B({
      id: "CY0726SS112",
      name: "Sanal Sabu",
      dept: "DEP-02",
      designation: "Django Developer",
      manager: "CY0824SD301",
      joining: "2026-07-25",
      salary: 72e3,
      grade: "E1",
      email: "sanal.sabu@cyethack.com",
      phone: "+91 98110 20112",
      gender: "Male",
      dob: "1999-02-14",
      location: "Client site",
      experience: "1 yr",
      bloodGroup: "O-",
    }),
    B({
      id: "CY0321NS302",
      name: "Nikhil Sharma",
      dept: "DEP-01",
      designation: "SOC Manager",
      manager: "CY0125JS201",
      joining: "2023-04-03",
      salary: 186e3,
      grade: "M2",
      gender: "Male",
      dob: "1987-11-02",
      experience: "13 yrs",
    }),
    B({
      id: "CY0415RM113",
      name: "Rahul Mehta",
      dept: "DEP-01",
      designation: "SOC Analyst",
      manager: "CY0321NS302",
      joining: "2023-03-10",
      salary: 62e3,
      grade: "E2",
      gender: "Male",
      dob: "1996-08-21",
      experience: "4 yrs",
    }),
    B({
      id: "CY0512VS114",
      name: "Vikram Singh",
      dept: "DEP-01",
      designation: "Security Engineer",
      manager: "CY0321NS302",
      joining: "2022-08-01",
      salary: 118e3,
      grade: "E3",
      gender: "Male",
      dob: "1992-07-18",
      location: "Remote",
      experience: "6 yrs",
    }),
    B({
      id: "CY1001PN115",
      name: "Priya Nair",
      dept: "DEP-02",
      designation: "Frontend Developer",
      manager: "CY0824SD301",
      joining: "2023-07-03",
      salary: 92e3,
      grade: "E2",
      gender: "Female",
      dob: "1996-03-14",
      experience: "3 yrs",
    }),
    B({
      id: "CY0124NK116",
      name: "Neha Kapoor",
      dept: "DEP-02",
      designation: "Engineering Lead",
      manager: "CY0125JS201",
      joining: "2022-01-20",
      salary: 205e3,
      grade: "M2",
      gender: "Female",
      dob: "1989-11-05",
      experience: "11 yrs",
    }),
    B({
      id: "CY1116AG117",
      name: "Aviral Gupta",
      dept: "DEP-02",
      designation: "Backend Developer",
      manager: "CY0824SD301",
      joining: "2024-11-01",
      salary: 84e3,
      grade: "E1",
      gender: "Male",
      dob: "1998-12-02",
      status: "Probation",
      experience: "2 yrs",
    }),
    B({
      id: "CY0605DP125",
      name: "Dev Patel",
      dept: "DEP-02",
      designation: "DevSecOps Engineer",
      manager: "CY0124NK116",
      joining: "2026-06-05",
      salary: 128e3,
      grade: "E3",
      gender: "Male",
      dob: "1993-05-27",
      location: "Remote",
      experience: "6 yrs",
    }),
    B({
      id: "CY0927SR118",
      name: "Sanjay Rao",
      dept: "DEP-03",
      designation: "Sales Manager",
      manager: "CY0125JS201",
      joining: "2021-09-12",
      salary: 16e4,
      grade: "M2",
      gender: "Male",
      dob: "1987-06-27",
      experience: "13 yrs",
    }),
    B({
      id: "CY0419KG119",
      name: "Karan Gupta",
      dept: "DEP-03",
      designation: "Sales Executive",
      manager: "CY0927SR118",
      joining: "2024-02-19",
      salary: 54e3,
      grade: "E1",
      gender: "Male",
      dob: "1997-04-09",
      experience: "3 yrs",
    }),
    B({
      id: "CY0825ZK120",
      name: "Zoya Khan",
      dept: "DEP-03",
      designation: "Sales Executive",
      manager: "CY0927SR118",
      joining: "2025-08-04",
      salary: 52e3,
      grade: "E1",
      gender: "Female",
      dob: "1998-01-15",
      location: "Gurugram",
      experience: "2 yrs",
    }),
    B({
      id: "CY0521MI121",
      name: "Meera Iyer",
      dept: "DEP-04",
      designation: "Operations Lead",
      manager: "CY0125JS201",
      joining: "2021-05-04",
      salary: 132e3,
      grade: "M1",
      gender: "Female",
      dob: "1991-08-21",
      experience: "10 yrs",
    }),
    B({
      id: "CY1025RV122",
      name: "Rohit Verma",
      dept: "DEP-04",
      designation: "Operations Executive",
      manager: "CY0521MI121",
      joining: "2023-11-22",
      salary: 58e3,
      grade: "E2",
      gender: "Male",
      dob: "1993-02-25",
      location: "Remote",
      status: "On Leave",
      experience: "5 yrs",
    }),
    B({
      id: "CY0803AM124",
      name: "Arjun Mehta",
      dept: "DEP-04",
      designation: "Operations Executive",
      manager: "CY0521MI121",
      joining: "2025-03-17",
      salary: 47e3,
      grade: "E1",
      gender: "Male",
      dob: "1999-09-08",
      experience: "2 yrs",
    }),
    B({
      id: "CY1016SI123",
      name: "Sneha Iyer",
      dept: "DEP-05",
      designation: "HR Executive",
      manager: "CY0125JS201",
      joining: "2024-06-10",
      salary: 49e3,
      grade: "E1",
      gender: "Female",
      dob: "1998-10-16",
      experience: "2 yrs",
    }),
  ],
  Ss = [
    "Personal Information",
    "Contact Information",
    "Bank Details",
    "Government ID",
    "Educational Documents",
    "Previous Employment",
    "Offer Letter",
    "Joining Letter",
    "Company Policies",
    "IT Equipment",
    "Email Account",
    "System Access",
    "Department Assignment",
    "Manager Assignment",
  ],
  Ht = [
    "Exit interview scheduled",
    "Knowledge handover completed",
    "Company assets returned (laptop, ID, access card)",
    "System & email access revoked",
    "Final settlement processed",
    "Experience letter issued",
  ],
  Rs = [
    {
      id: "JOB-101",
      title: "Senior SOC Analyst",
      dept: "DEP-01",
      designation: "SOC Analyst",
      location: "Noida",
      employmentType: "Full-time",
      workMode: "On-site",
      experience: "4-6 yrs",
      qualification: "B.Tech / BCA",
      skills: "SIEM, Threat Hunting, EDR",
      salMin: "₹9.0L",
      salMax: "₹15.0L",
      vacancies: 2,
      deadline: "2026-11-30",
      recruiter: "CY0125JS201",
      description:
        "Investigate and respond to security incidents; tune detections.",
      status: "Open",
    },
    {
      id: "JOB-102",
      title: "React Frontend Developer",
      dept: "DEP-02",
      designation: "Frontend Developer",
      location: "Noida",
      employmentType: "Full-time",
      workMode: "Hybrid",
      experience: "2-4 yrs",
      qualification: "B.Tech",
      skills: "React, TypeScript, CSS",
      salMin: "₹8.0L",
      salMax: "₹14.0L",
      vacancies: 1,
      deadline: "2026-11-20",
      recruiter: "CY0125JS201",
      description: "Build the customer-facing dashboard and internal tools.",
      status: "Open",
    },
    {
      id: "JOB-103",
      title: "Enterprise Sales Executive",
      dept: "DEP-03",
      designation: "Sales Executive",
      location: "Noida",
      employmentType: "Full-time",
      workMode: "On-site",
      experience: "2-5 yrs",
      qualification: "MBA preferred",
      skills: "B2B Sales, VAPT domain",
      salMin: "₹6.0L",
      salMax: "₹10.0L",
      vacancies: 3,
      deadline: "2026-12-15",
      recruiter: "CY0927SR118",
      description: "Own the CERT-In / VAPT services pipeline for North India.",
      status: "Published",
    },
    {
      id: "JOB-104",
      title: "DevSecOps Engineer",
      dept: "DEP-02",
      designation: "DevSecOps Engineer",
      location: "Remote",
      employmentType: "Full-time",
      workMode: "Remote",
      experience: "3-6 yrs",
      qualification: "B.Tech",
      skills: "CI/CD, Kubernetes, SAST/DAST",
      salMin: "₹12.0L",
      salMax: "₹20.0L",
      vacancies: 1,
      deadline: "2027-01-01",
      recruiter: "CY0124NK116",
      description: "Own the pipeline and cloud security posture.",
      status: "Draft",
    },
    {
      id: "JOB-105",
      title: "HR Executive",
      dept: "DEP-05",
      designation: "HR Executive",
      location: "Noida",
      employmentType: "Full-time",
      workMode: "On-site",
      experience: "1-3 yrs",
      qualification: "MBA HR",
      skills: "Recruitment, Onboarding, HRMS",
      salMin: "₹4.5L",
      salMax: "₹7.5L",
      vacancies: 1,
      deadline: "2026-11-12",
      recruiter: "CY0125JS201",
      description: "Support the full-cycle recruitment and employee lifecycle.",
      status: "Closed",
    },
  ],
  Ds = [
    {
      id: "CAN-2001",
      name: "Ishaan Malhotra",
      email: "ishaan.m@example.com",
      phone: "+91 90000 12001",
      location: "Delhi",
      qualification: "B.Tech CSE",
      experience: "5 yrs",
      skills: "SIEM, Splunk, IR",
      jobId: "JOB-101",
      applied: "2026-08-18",
      recruiter: "CY0125JS201",
      source: "LinkedIn",
      stage: "Interview",
      notes: "Strong incident-response background.",
    },
    {
      id: "CAN-2002",
      name: "Ananya Rao",
      email: "ananya.rao@example.com",
      phone: "+91 90000 12002",
      location: "Noida",
      qualification: "B.Tech IT",
      experience: "3 yrs",
      skills: "React, TS, Redux",
      jobId: "JOB-102",
      applied: "2026-08-22",
      recruiter: "CY0125JS201",
      source: "Careers page",
      stage: "Technical Round",
      notes: "Good portfolio; clean React code.",
    },
    {
      id: "CAN-2003",
      name: "Zoya Sheikh",
      email: "zoya.sheikh@example.com",
      phone: "+91 90000 12003",
      location: "Gurugram",
      qualification: "MBA",
      experience: "4 yrs",
      skills: "B2B Sales",
      jobId: "JOB-103",
      applied: "2026-08-25",
      recruiter: "CY0927SR118",
      source: "Referral",
      stage: "Shortlisted",
      notes: "Referred by Sanjay Rao.",
    },
    {
      id: "CAN-2004",
      name: "Devansh Patel",
      email: "devansh.patel@example.com",
      phone: "+91 90000 12004",
      location: "Remote",
      qualification: "B.Tech",
      experience: "6 yrs",
      skills: "K8s, CI/CD",
      jobId: "JOB-104",
      applied: "2026-08-28",
      recruiter: "CY0124NK116",
      source: "LinkedIn",
      stage: "Applied",
      notes: "",
    },
    {
      id: "CAN-2005",
      name: "Ritika Sharma",
      email: "ritika.s@example.com",
      phone: "+91 90000 12005",
      location: "Delhi",
      qualification: "B.Tech",
      experience: "4 yrs",
      skills: "EDR, Threat Hunting",
      jobId: "JOB-101",
      applied: "2026-08-15",
      recruiter: "CY0125JS201",
      source: "Naukri",
      stage: "HR Round",
      notes: "Cleared technical round comfortably.",
    },
    {
      id: "CAN-2006",
      name: "Arjun Nanda",
      email: "arjun.n@example.com",
      phone: "+91 90000 12006",
      location: "Noida",
      qualification: "B.Tech",
      experience: "3 yrs",
      skills: "React, Next.js",
      jobId: "JOB-102",
      applied: "2026-08-10",
      recruiter: "CY0125JS201",
      source: "Careers page",
      stage: "Selected",
      notes: "Top choice for the frontend role.",
    },
    {
      id: "CAN-2007",
      name: "Fatima Sheikh",
      email: "fatima.s@example.com",
      phone: "+91 90000 12007",
      location: "Mumbai",
      qualification: "MBA",
      experience: "5 yrs",
      skills: "Enterprise sales",
      jobId: "JOB-103",
      applied: "2026-08-05",
      recruiter: "CY0927SR118",
      source: "LinkedIn",
      stage: "Rejected",
      notes: "Compensation expectation out of band.",
    },
    {
      id: "CAN-2008",
      name: "Kabir Chawla",
      email: "kabir.c@example.com",
      phone: "+91 90000 12008",
      location: "Noida",
      qualification: "B.Tech",
      experience: "4 yrs",
      skills: "SIEM, Python",
      jobId: "JOB-101",
      applied: "2026-08-26",
      recruiter: "CY0125JS201",
      source: "Referral",
      stage: "Screening",
      notes: "",
    },
  ],
  Ms = [
    {
      id: "INT-301",
      candidateId: "CAN-2001",
      type: "Technical Interview",
      date: "2026-10-22",
      time: "11:00 AM",
      interviewer: "CY0321NS302",
      mode: "Video",
      link: "https://meet.example/soc-101",
      status: "Scheduled",
      rating: "",
      feedback: "",
    },
    {
      id: "INT-302",
      candidateId: "CAN-2002",
      type: "Technical Interview",
      date: "2026-10-09",
      time: "03:30 PM",
      interviewer: "CY0124NK116",
      mode: "Video",
      link: "https://meet.example/fe-102",
      status: "Completed",
      rating: "4/5",
      feedback: "Solid fundamentals, good communication.",
    },
    {
      id: "INT-303",
      candidateId: "CAN-2005",
      type: "HR Interview",
      date: "2026-10-20",
      time: "12:00 PM",
      interviewer: "CY0125JS201",
      mode: "On-site",
      link: "",
      status: "Scheduled",
      rating: "",
      feedback: "",
    },
    {
      id: "INT-304",
      candidateId: "CAN-2006",
      type: "Final Interview",
      date: "2026-10-02",
      time: "10:00 AM",
      interviewer: "CY0124NK116",
      mode: "On-site",
      link: "",
      status: "Selected",
      rating: "5/5",
      feedback: "Excellent — recommend offer.",
    },
  ],
  Us = [
    {
      id: "OFF-401",
      candidateId: "CAN-2006",
      jobId: "JOB-102",
      joining: "2026-11-02",
      salary: 82e3,
      employmentType: "Full-time",
      manager: "CY0124NK116",
      offerDate: "2026-10-01",
      expiry: "2026-10-14",
      status: "Sent",
    },
    {
      id: "OFF-402",
      candidateId: "CAN-2003",
      jobId: "JOB-103",
      joining: "2026-11-16",
      salary: 66e3,
      employmentType: "Full-time",
      manager: "CY0927SR118",
      offerDate: "2026-10-05",
      expiry: "2026-10-19",
      status: "Draft",
    },
  ],
  Ts = [
    {
      id: "ONB-501",
      candidateId: "CAN-2006",
      name: "Arjun Nanda",
      dept: "DEP-02",
      joining: "2026-11-02",
      done: [
        "Personal Information",
        "Contact Information",
        "Offer Letter",
        "Joining Letter",
        "Department Assignment",
        "Manager Assignment",
      ],
    },
  ],
  _s = [
    {
      id: "PRJ-01",
      name: "FinServe VAPT",
      client: "FinServe Bank",
      dept: "DEP-01",
      manager: "CY0321NS302",
      start: "2026-07-01",
      end: "2026-11-20",
      budget: "₹28.0L",
      priority: "High",
      status: "Active",
      progress: 74,
      members: ["CY0415RM113", "CY0512VS114"],
      description: "End-to-end VAPT across the retail banking stack.",
    },
    {
      id: "PRJ-02",
      name: "HRMS Portal v2",
      client: "Internal",
      dept: "DEP-02",
      manager: "CY0124NK116",
      start: "2026-06-15",
      end: "2026-12-10",
      budget: "₹12.0L",
      priority: "Medium",
      status: "Active",
      progress: 58,
      members: ["CY1001PN115", "CY1116AG117", "CY0525RS109"],
      description: "Self-service HR portal for every employee.",
    },
    {
      id: "PRJ-03",
      name: "Retail Chain Pentest",
      client: "MartMax",
      dept: "DEP-01",
      manager: "CY0321NS302",
      start: "2026-08-05",
      end: "2026-11-12",
      budget: "₹9.0L",
      priority: "High",
      status: "Active",
      progress: 40,
      members: ["CY0512VS114"],
      description: "Perimeter and store-network penetration test.",
    },
    {
      id: "PRJ-04",
      name: "Sales CRM Rollout",
      client: "Internal",
      dept: "DEP-03",
      manager: "CY0927SR118",
      start: "2026-09-01",
      end: "2027-01-30",
      budget: "₹6.0L",
      priority: "Low",
      status: "Planning",
      progress: 8,
      members: ["CY0419KG119", "CY0825ZK120"],
      description: "Move the pipeline off spreadsheets.",
    },
    {
      id: "PRJ-05",
      name: "Gov Portal Audit",
      client: "State e-Gov",
      dept: "DEP-01",
      manager: "CY0321NS302",
      start: "2026-05-10",
      end: "2026-09-30",
      budget: "₹15.0L",
      priority: "High",
      status: "Completed",
      progress: 100,
      members: ["CY0415RM113", "CY0512VS114"],
      description: "Security audit and remediation plan.",
    },
  ],
  As = [
    {
      id: "TSK-01",
      title: "External network VAPT — FinServe",
      projectId: "PRJ-01",
      assignee: "CY0415RM113",
      assignedBy: "CY0321NS302",
      priority: "High",
      start: "2026-09-20",
      due: "2026-10-28",
      status: "In Progress",
      progress: 65,
      est: 40,
      actual: 26,
    },
    {
      id: "TSK-02",
      title: "Web app pentest report — FinServe",
      projectId: "PRJ-01",
      assignee: "CY0512VS114",
      assignedBy: "CY0321NS302",
      priority: "Critical",
      start: "2026-10-05",
      due: "2026-11-04",
      status: "To Do",
      progress: 0,
      est: 24,
      actual: 0,
    },
    {
      id: "TSK-03",
      title: "Leave calendar module",
      projectId: "PRJ-02",
      assignee: "CY1001PN115",
      assignedBy: "CY0124NK116",
      priority: "Medium",
      start: "2026-09-25",
      due: "2026-10-12",
      status: "Completed",
      progress: 100,
      est: 16,
      actual: 15,
    },
    {
      id: "TSK-04",
      title: "Payroll API integration",
      projectId: "PRJ-02",
      assignee: "CY1116AG117",
      assignedBy: "CY0124NK116",
      priority: "High",
      start: "2026-10-02",
      due: "2026-11-08",
      status: "In Progress",
      progress: 30,
      est: 32,
      actual: 9,
    },
    {
      id: "TSK-05",
      title: "MartMax store network scan",
      projectId: "PRJ-03",
      assignee: "CY0512VS114",
      assignedBy: "CY0321NS302",
      priority: "High",
      start: "2026-09-28",
      due: "2026-10-10",
      status: "Overdue",
      progress: 50,
      est: 20,
      actual: 12,
    },
    {
      id: "TSK-06",
      title: "CRM data migration plan",
      projectId: "PRJ-04",
      assignee: "CY0419KG119",
      assignedBy: "CY0927SR118",
      priority: "Low",
      start: "2026-10-03",
      due: "2026-11-15",
      status: "To Do",
      progress: 0,
      est: 12,
      actual: 0,
    },
    {
      id: "TSK-07",
      title: "Final report — Gov Portal",
      projectId: "PRJ-05",
      assignee: "CY0415RM113",
      assignedBy: "CY0321NS302",
      priority: "Medium",
      start: "2026-09-20",
      due: "2026-09-29",
      status: "Completed",
      progress: 100,
      est: 18,
      actual: 18,
    },
    {
      id: "TSK-08",
      title: "Remediation review — FinServe",
      projectId: "PRJ-01",
      assignee: "CY0512VS114",
      assignedBy: "CY0321NS302",
      priority: "Medium",
      start: "2026-10-05",
      due: "2026-11-06",
      status: "Review",
      progress: 80,
      est: 10,
      actual: 8,
    },
    {
      id: "TSK-09",
      title: "Attendance module API integration",
      projectId: "PRJ-02",
      assignee: "CY0525RS109",
      assignedBy: "CY0824SD301",
      priority: "High",
      start: "2026-10-01",
      due: "2026-10-14",
      status: "Overdue",
      progress: 45,
      est: 24,
      actual: 18,
    },
    {
      id: "TSK-10",
      title: "Leave approval workflow — edge cases",
      projectId: "PRJ-02",
      assignee: "CY0226AR110",
      assignedBy: "CY0824SD301",
      priority: "Medium",
      start: "2026-10-06",
      due: "2026-10-22",
      status: "In Progress",
      progress: 60,
      est: 16,
      actual: 9,
    },
    {
      id: "TSK-11",
      title: "Payslip export — test coverage",
      projectId: "PRJ-02",
      assignee: "CY0626AD111",
      assignedBy: "CY0824SD301",
      priority: "Low",
      start: "2026-10-10",
      due: "2026-10-27",
      status: "To Do",
      progress: 0,
      est: 12,
      actual: 0,
    },
  ],
  js = [
    {
      id: "TGT-01",
      employeeId: "CY0415RM113",
      dept: "DEP-01",
      name: "Vulnerabilities triaged",
      kpi: "Tickets closed",
      target: 120,
      achieved: 96,
      unit: "tickets",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 30,
      status: "In Progress",
    },
    {
      id: "TGT-02",
      employeeId: "CY0512VS114",
      dept: "DEP-01",
      name: "Pentest reports delivered",
      kpi: "Reports",
      target: 6,
      achieved: 5,
      unit: "reports",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 40,
      status: "In Progress",
    },
    {
      id: "TGT-03",
      employeeId: "CY1001PN115",
      dept: "DEP-02",
      name: "UI stories shipped",
      kpi: "Story points",
      target: 80,
      achieved: 82,
      unit: "points",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 35,
      status: "Achieved",
    },
    {
      id: "TGT-04",
      employeeId: "CY0419KG119",
      dept: "DEP-03",
      name: "Qualified leads",
      kpi: "SQLs",
      target: 40,
      achieved: 22,
      unit: "leads",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 50,
      status: "In Progress",
    },
    {
      id: "TGT-05",
      employeeId: "CY1116AG117",
      dept: "DEP-02",
      name: "API endpoints delivered",
      kpi: "Endpoints",
      target: 25,
      achieved: 9,
      unit: "endpoints",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 30,
      status: "In Progress",
    },
    {
      id: "TGT-06",
      employeeId: "CY1025RV122",
      dept: "DEP-04",
      name: "Process SLAs met",
      kpi: "SLA %",
      target: 95,
      achieved: 70,
      unit: "%",
      start: "2026-07-01",
      end: "2026-12-31",
      weightage: 25,
      status: "Partially Achieved",
    },
  ],
  Hs = [
    {
      id: "REV-01",
      employeeId: "CY0415RM113",
      cycle: "Quarterly",
      period: "Q2 2026",
      score: 82,
      rating: "Excellent",
      manager: "CY0321NS302",
      date: "2026-07-05",
      comments: "Reliable analyst, strong ownership.",
    },
    {
      id: "REV-02",
      employeeId: "CY1001PN115",
      cycle: "Quarterly",
      period: "Q2 2026",
      score: 88,
      rating: "Outstanding",
      manager: "CY0124NK116",
      date: "2026-07-06",
      comments: "Shipped the calendar module ahead of time.",
    },
    {
      id: "REV-03",
      employeeId: "CY0419KG119",
      cycle: "Quarterly",
      period: "Q2 2026",
      score: 64,
      rating: "Needs Improvement",
      manager: "CY0927SR118",
      date: "2026-07-07",
      comments: "Lead conversion below target; coaching in place.",
    },
    {
      id: "REV-04",
      employeeId: "CY0512VS114",
      cycle: "Quarterly",
      period: "Q2 2026",
      score: 79,
      rating: "Good",
      manager: "CY0321NS302",
      date: "2026-07-05",
      comments: "Consistent delivery on pentests.",
    },
  ],
  Is = [
    {
      id: "TRN-01",
      name: "Advanced Threat Hunting",
      employeeId: "CY0415RM113",
      trainer: "External — SANS",
      dept: "DEP-01",
      start: "2026-10-10",
      end: "2026-10-14",
      status: "In Progress",
      completion: 40,
      certification: "GCTI (pending)",
    },
    {
      id: "TRN-02",
      name: "React Performance Workshop",
      employeeId: "CY1001PN115",
      trainer: "CY0124NK116",
      dept: "DEP-02",
      start: "2026-09-20",
      end: "2026-09-21",
      status: "Completed",
      completion: 100,
      certification: "Internal",
    },
    {
      id: "TRN-03",
      name: "POSH & Compliance",
      employeeId: "CY0419KG119",
      trainer: "CY0125JS201",
      dept: "DEP-03",
      start: "2026-10-22",
      end: "2026-10-22",
      status: "Not Started",
      completion: 0,
      certification: "—",
    },
  ],
  Vs = [
    {
      id: "PMO-01",
      employeeId: "CY0415RM113",
      from: "SOC Analyst",
      to: "Senior SOC Analyst",
      effective: "2026-11-01",
      prevSalary: 62e3,
      newSalary: 75e3,
      reason: "Consistent high performance",
      approvedBy: "CY0321NS302",
    },
  ],
  Os = [
    {
      id: "TRF-01",
      employeeId: "CY1025RV122",
      fromDept: "DEP-04",
      toDept: "DEP-01",
      fromLoc: "Remote",
      toLoc: "Noida",
      effective: "2026-11-15",
      reason: "SOC capacity expansion",
      approvedBy: "CY0321NS302",
    },
  ],
  Ls = [
    {
      id: "EXT-01",
      employeeId: "CY0825ZK120",
      resignationDate: "2026-09-20",
      lastDay: "2026-12-11",
      reason: "Higher studies",
      noticePeriod: "60 days",
      assetReturn: "Pending",
      clearance: "Pending",
      settlement: "Pending",
      status: "Notice Period",
    },
  ],
  $s = [
    {
      id: "DOC-01",
      name: "Offer Letter — Arjun Nanda",
      type: "Offer Letter",
      owner: "CAN-2006",
      uploaded: "2026-10-01",
      status: "Signed",
    },
    {
      id: "DOC-02",
      name: "Resume — Ishaan Malhotra",
      type: "Resume/CV",
      owner: "CAN-2001",
      uploaded: "2026-08-18",
      status: "Verified",
    },
    {
      id: "DOC-03",
      name: "ID Proof — Priya Nair",
      type: "ID Document",
      owner: "CY1001PN115",
      uploaded: "2023-07-03",
      status: "Verified",
    },
    {
      id: "DOC-04",
      name: "Experience Letter — Rahul Mehta",
      type: "Experience Letter",
      owner: "CY0415RM113",
      uploaded: "2023-03-10",
      status: "Verified",
    },
    {
      id: "DOC-05",
      name: "Degree Certificate — Aviral Gupta",
      type: "Qualification",
      owner: "CY1116AG117",
      uploaded: "2024-11-01",
      status: "Pending",
    },
    {
      id: "DOC-06",
      name: "Signed NDA — Gangarapu Rohith Sai Ganesh",
      type: "Joining Document",
      owner: "CY0525RS109",
      uploaded: "2025-11-05",
      status: "Signed",
    },
    {
      id: "DOC-07",
      name: "CYETHACK Employee Handbook FY26-27",
      type: "HR Manual",
      owner: null,
      uploaded: "2026-04-01",
      status: "Verified",
    },
    {
      id: "DOC-08",
      name: "Diwali Holiday Circular",
      type: "Company Circular",
      owner: null,
      uploaded: "2026-10-05",
      status: "Verified",
    },
  ],
  Ys = [
    {
      id: "ANN-01",
      title: "Revised leave policy effective 1 November",
      body: "Casual leave increases to 12 days a year; comp-off validity is now 4 months. See the HR handbook for details.",
      author: "HR",
      date: "2026-10-01",
      pinned: !0,
    },
    {
      id: "ANN-02",
      title: "Cybersecurity awareness training — 22 Oct",
      body: "Mandatory 2-hour session for all staff. Slots are published in the Performance module.",
      author: "L&D",
      date: "2026-10-05",
      pinned: !1,
    },
    {
      id: "ANN-03",
      title: "Diwali holiday schedule published",
      body: "Offices closed 7–9 Nov. The on-call roster has been shared with the SOC leads.",
      author: "Admin",
      date: "2026-10-08",
      pinned: !1,
    },
  ],
  Bs = [
    {
      id: "TCK-001",
      subject: "Payslip not visible for September",
      category: "Payroll",
      message: "I cannot see my September payslip under My Documents.",
      by: "CY1001PN115",
      date: "2026-10-04",
      status: "Open",
    },
    {
      id: "TCK-002",
      subject: "Update my emergency contact",
      category: "HR / Records",
      message: "Please help update my emergency contact number.",
      by: "CY0419KG119",
      date: "2026-10-03",
      status: "Resolved",
    },
  ],
  Fs = [
    {
      id: "LR-1019",
      employeeId: "CY0125JS201",
      type: "Casual Leave",
      from: "2026-10-05",
      to: "2026-10-05",
      days: 1,
      halfDay: !1,
      reason: "Bank & registration work",
      appliedOn: "2026-09-28",
      status: "Approved",
      managerNote: "",
      decidedAt: "2026-09-29T15:40:00",
    },
    {
      id: "LR-1020",
      employeeId: "CY1001PN115",
      type: "Casual Leave",
      from: "2026-09-14",
      to: "2026-09-14",
      days: 1,
      halfDay: !1,
      reason: "Personal errand",
      appliedOn: "2026-09-10",
      status: "Rejected",
      managerNote: "Release week — please reschedule",
      decidedAt: "2026-09-11T10:15:00",
    },
    {
      id: "LR-1021",
      employeeId: "CY0415RM113",
      type: "Sick Leave",
      from: "2026-09-20",
      to: "2026-09-21",
      days: 2,
      halfDay: !1,
      reason: "Viral fever",
      appliedOn: "2026-09-20",
      status: "Approved",
      managerNote: "",
      decidedAt: "2026-09-20T09:05:00",
    },
    {
      id: "LR-1022",
      employeeId: "CY1025RV122",
      type: "Earned Leave",
      from: "2026-10-12",
      to: "2026-10-23",
      days: 10,
      halfDay: !1,
      reason: "Family function out of town",
      appliedOn: "2026-09-25",
      status: "Approved",
      managerNote: "Handover completed to Arjun.",
      decidedAt: "2026-09-26T17:20:00",
    },
    {
      id: "LR-1023",
      employeeId: "CY1116AG117",
      type: "Work From Home",
      from: "2026-10-19",
      to: "2026-10-19",
      days: 1,
      halfDay: !1,
      reason: "Fibre installation at home",
      appliedOn: "2026-10-12",
      status: "Approved",
      managerNote: "",
      decidedAt: "2026-10-12T18:05:00",
    },
    {
      id: "LR-1024",
      employeeId: "CY0525RS109",
      type: "Earned Leave",
      from: "2026-10-29",
      to: "2026-10-30",
      days: 2,
      halfDay: !1,
      reason: "Trip to Jaipur",
      appliedOn: "2026-10-13",
      status: "Pending",
      managerNote: "",
    },
    {
      id: "LR-1025",
      employeeId: "CY0825ZK120",
      type: "Casual Leave",
      from: "2026-10-23",
      to: "2026-10-23",
      days: 1,
      halfDay: !1,
      reason: "College reunion",
      appliedOn: "2026-10-14",
      status: "Pending",
      managerNote: "",
    },
    {
      id: "LR-1026",
      employeeId: "CY0419KG119",
      type: "Sick Leave",
      from: "2026-10-16",
      to: "2026-10-16",
      days: 0.5,
      halfDay: !0,
      reason: "Dentist appointment",
      appliedOn: "2026-10-15",
      status: "Pending",
      managerNote: "",
    },
  ],
  Fa = [
    { date: "2026-11-08", name: "Diwali" },
    { date: "2026-11-09", name: "Govardhan Puja" },
    { date: "2026-12-25", name: "Christmas" },
    { date: "2027-01-01", name: "New Year" },
    { date: "2027-01-26", name: "Republic Day" },
    { date: "2027-03-04", name: "Holi" },
  ];
function Gs() {
  return [
    { stage: "Applied", count: 128, color: "#7FD4C1" },
    { stage: "Screening", count: 64, color: "#63BBA8" },
    { stage: "Interview", count: 28, color: "#509888" },
    { stage: "Offer", count: 12, color: "#3F7A6E" },
    { stage: "Joined", count: 6, color: "#2F5D54" },
  ];
}
function Js() {
  const e = new Date(),
    t = (l) => {
      const u = new Date(e);
      return (
        u.setDate(u.getDate() + l),
        {
          day: K(u.getDate()),
          month: [
            "Jan",
            "Feb",
            "Mar",
            "Apr",
            "May",
            "Jun",
            "Jul",
            "Aug",
            "Sep",
            "Oct",
            "Nov",
            "Dec",
          ][u.getMonth()],
        }
      );
    },
    a = t(3),
    r = t(7),
    n = t(10),
    i = t(13);
  return [
    { ...a, title: "Priya Nair's birthday", detail: "Engineering" },
    { ...r, title: "Monthly payroll pay date", detail: "Finance & HR" },
    { ...n, title: "Q3 performance reviews begin", detail: "All departments" },
    {
      ...i,
      title: "New-joiner orientation",
      detail: "1 joiner · Conference Room A",
    },
  ];
}
const Ks = [
  {
    id: "TTK-01",
    title: "Q4 Security Audit Planning",
    description:
      "Plan and schedule Q4 security audits for all client projects. @CY0321NS302 please review the timeline.",
    status: "In Progress",
    priority: "High",
    startDate: "2026-10-01",
    dueDate: "2026-10-31",
    completedAt: null,
    assignedTo: ["CY0321NS302", "CY0415RM113"],
    createdBy: "CY0125JS201",
    project: "PRJ-01",
    team: "Security Operations",
    tags: ["planning", "audit", "q4"],
    estimatedHours: 20,
    actualHours: 8,
    reminders: [],
    history: [
      {
        id: "HST-01",
        action: "created",
        performedBy: "CY0125JS201",
        performedAt: "2026-09-28T10:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-09-28T10:00:00Z",
    updatedAt: "2026-10-05T14:30:00Z",
  },
  {
    id: "TTK-02",
    title: "HRMS Portal - Leave Calendar Module",
    description:
      "Complete the leave calendar module with month/week/agenda views. @CY1001PN115 @CY1116AG117",
    status: "Completed",
    priority: "Medium",
    startDate: "2026-09-15",
    dueDate: "2026-10-15",
    completedAt: "2026-10-12T16:00:00Z",
    assignedTo: ["CY1001PN115", "CY1116AG117"],
    createdBy: "CY0124NK116",
    project: "PRJ-02",
    team: "Engineering",
    tags: ["frontend", "calendar", "leave"],
    estimatedHours: 40,
    actualHours: 38,
    reminders: [],
    history: [
      {
        id: "HST-02",
        action: "created",
        performedBy: "CY0124NK116",
        performedAt: "2026-09-10T09:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
      {
        id: "HST-03",
        action: "status_changed",
        performedBy: "CY1001PN115",
        performedAt: "2026-10-12T16:00:00Z",
        details: 'Status changed from "In Progress" to "Completed"',
        field: "status",
        oldValue: "In Progress",
        newValue: "Completed",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-09-10T09:00:00Z",
    updatedAt: "2026-10-12T16:00:00Z",
  },
  {
    id: "TTK-03",
    title: "Payroll API Integration Testing",
    description:
      "Test payroll API endpoints with various edge cases. Ensure tax calculations are correct.",
    status: "In Progress",
    priority: "High",
    startDate: "2026-10-10",
    dueDate: "2026-10-25",
    completedAt: null,
    assignedTo: ["CY0626AD111", "CY1116AG117"],
    createdBy: "CY0824SD301",
    project: "PRJ-02",
    team: "Engineering",
    tags: ["backend", "payroll", "testing"],
    estimatedHours: 24,
    actualHours: 12,
    reminders: [],
    history: [
      {
        id: "HST-04",
        action: "created",
        performedBy: "CY0824SD301",
        performedAt: "2026-10-08T11:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-08T11:00:00Z",
    updatedAt: "2026-10-15T10:00:00Z",
  },
  {
    id: "TTK-04",
    title: "MartMax Store Network Penetration Test",
    description:
      "Perform penetration testing on MartMax store network infrastructure. @CY0512VS114",
    status: "To Do",
    priority: "Critical",
    startDate: "2026-10-20",
    dueDate: "2026-11-05",
    completedAt: null,
    assignedTo: ["CY0512VS114"],
    createdBy: "CY0321NS302",
    project: "PRJ-03",
    team: "Security Operations",
    tags: ["pentest", "network", "retail"],
    estimatedHours: 32,
    actualHours: 0,
    reminders: [],
    history: [
      {
        id: "HST-05",
        action: "created",
        performedBy: "CY0321NS302",
        performedAt: "2026-10-18T14:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-18T14:00:00Z",
    updatedAt: "2026-10-18T14:00:00Z",
  },
  {
    id: "TTK-05",
    title: "Sales CRM Data Migration",
    description:
      "Plan and execute CRM data migration from legacy system. @CY0419KG119 @CY0825ZK120",
    status: "To Do",
    priority: "Medium",
    startDate: "2026-10-25",
    dueDate: "2026-11-20",
    completedAt: null,
    assignedTo: ["CY0419KG119", "CY0825ZK120"],
    createdBy: "CY0927SR118",
    project: "PRJ-04",
    team: "Sales & Marketing",
    tags: ["crm", "migration", "sales"],
    estimatedHours: 30,
    actualHours: 0,
    reminders: [],
    history: [
      {
        id: "HST-06",
        action: "created",
        performedBy: "CY0927SR118",
        performedAt: "2026-10-15T10:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-15T10:00:00Z",
    updatedAt: "2026-10-15T10:00:00Z",
  },
  {
    id: "TTK-06",
    title: "Employee Onboarding Checklist Update",
    description:
      "Update onboarding checklist for new compliance requirements. @CY1016SI123",
    status: "In Review",
    priority: "Low",
    startDate: "2026-10-05",
    dueDate: "2026-10-20",
    completedAt: null,
    assignedTo: ["CY1016SI123"],
    createdBy: "CY0125JS201",
    project: null,
    team: "Human Resources",
    tags: ["onboarding", "compliance", "hr"],
    estimatedHours: 8,
    actualHours: 6,
    reminders: [],
    history: [
      {
        id: "HST-07",
        action: "created",
        performedBy: "CY0125JS201",
        performedAt: "2026-10-03T10:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-03T10:00:00Z",
    updatedAt: "2026-10-18T09:00:00Z",
  },
  {
    id: "TTK-07",
    title: "DevSecOps Pipeline Security Review",
    description:
      "Review and harden CI/CD pipeline security configurations. @CY0605DP125",
    status: "Blocked",
    priority: "Urgent",
    startDate: "2026-10-12",
    dueDate: "2026-10-28",
    completedAt: null,
    assignedTo: ["CY0605DP125"],
    createdBy: "CY0124NK116",
    project: "PRJ-02",
    team: "Engineering",
    tags: ["devsecops", "ci/cd", "security"],
    estimatedHours: 16,
    actualHours: 4,
    reminders: [],
    history: [
      {
        id: "HST-08",
        action: "created",
        performedBy: "CY0124NK116",
        performedAt: "2026-10-10T09:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
      {
        id: "HST-09",
        action: "status_changed",
        performedBy: "CY0605DP125",
        performedAt: "2026-10-16T11:00:00Z",
        details: 'Status changed from "In Progress" to "Blocked"',
        field: "status",
        oldValue: "In Progress",
        newValue: "Blocked",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-10T09:00:00Z",
    updatedAt: "2026-10-16T11:00:00Z",
  },
  {
    id: "TTK-08",
    title: "Quarterly Performance Review Cycle",
    description:
      "Initiate Q3 performance review cycle for all departments. Managers to complete by month end.",
    status: "To Do",
    priority: "Medium",
    startDate: "2026-10-15",
    dueDate: "2026-11-15",
    completedAt: null,
    assignedTo: ["CY0321NS302", "CY0124NK116", "CY0927SR118", "CY0521MI121"],
    createdBy: "CY0125JS201",
    project: null,
    team: "Human Resources",
    tags: ["performance", "review", "quarterly"],
    estimatedHours: 10,
    actualHours: 0,
    reminders: [],
    history: [
      {
        id: "HST-10",
        action: "created",
        performedBy: "CY0125JS201",
        performedAt: "2026-10-12T15:00:00Z",
        details: "Task created",
        field: "",
        oldValue: "",
        newValue: "",
      },
    ],
    deletedAt: null,
    deletedBy: null,
    createdAt: "2026-10-12T15:00:00Z",
    updatedAt: "2026-10-12T15:00:00Z",
  },
];
function qs() {
  return {
    version: 1,
    employees: Es.map((e) => ({ ...e })),
    departments: Ps.map((e) => ({ ...e })),
    designations: ws.map((e) => ({ ...e })),
    jobs: Rs.map((e) => ({ ...e })),
    candidates: Ds.map((e) => ({ ...e })),
    interviews: Ms.map((e) => ({ ...e })),
    offers: Us.map((e) => ({ ...e })),
    onboarding: Ts.map((e) => ({ ...e, done: [...e.done] })),
    onboardingItems: [...Ss],
    projects: _s.map((e) => ({ ...e, members: [...e.members] })),
    tasks: As.map((e) => ({ ...e })),
    teamTasks: Ks.map((e) => ({ ...e })),
    targets: js.map((e) => ({ ...e })),
    reviews: Hs.map((e) => ({ ...e })),
    training: Is.map((e) => ({ ...e })),
    promotions: Vs.map((e) => ({ ...e })),
    transfers: Os.map((e) => ({ ...e })),
    exits: Ls.map((e) => ({ ...e })),
    exitItems: [...Ht],
    exitChecklists: {},
    documents: $s.map((e) => ({ ...e })),
    announcements: Ys.map((e) => ({ ...e })),
    tickets: Bs.map((e) => ({ ...e })),
    todos: [],
    leaveRequests: Fs.map((e) => ({ ...e })),
    leaveBalance: { total: 24, used: 8, casual: 6, sick: 5, paidEarned: 5 },
    attendanceOverrides: {},
    locationLog: [],
    holidays: Fa.map((e) => ({ ...e })),
    payrollRuns: [],
    notifications: [
      {
        id: "NTF-1",
        text: "Rahul Mehta applied for Casual Leave (29–30 Oct)",
        time: "10 min ago",
        read: !1,
      },
      {
        id: "NTF-2",
        text: "Payroll draft for October is ready for review",
        time: "1 h ago",
        read: !1,
      },
      {
        id: "NTF-3",
        text: "3 new candidates applied for SOC Analyst",
        time: "2 h ago",
        read: !1,
      },
    ],
    audit: [],
    events: Js(),
    funnel: Gs(),
    currentUserId: "CY0125JS201",
    seq: 1026,
  };
}
Ne();
const It = "cyethackHRM.v1",
  Ga = 1;
let Et = !0;
function Ja() {
  if (Et === !1) return !1;
  try {
    const e = "__hrm_probe__";
    return (
      window.localStorage.setItem(e, "1"),
      window.localStorage.removeItem(e),
      !0
    );
  } catch {
    return ((Et = !1), !1);
  }
}
function zs(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  if (t.version !== Ga) return null;
  const a = qs(),
    r = { ...a };
  if (
    (Object.keys(a).forEach((n) => {
      const i = t[n];
      Array.isArray(a[n])
        ? Array.isArray(i) && (r[n] = i)
        : i !== void 0 && (r[n] = i);
    }),
    (r.currentUserId =
      typeof t.currentUserId == "string" ? t.currentUserId : a.currentUserId),
    (r.seq = typeof t.seq == "number" ? t.seq : a.seq),
    Array.isArray(t.leaveRequests) && t.leaveRequests.length)
  ) {
    const n = new Map(a.leaveRequests.map((i) => [i.id, i.decidedAt]));
    r.leaveRequests = t.leaveRequests.map((i) => {
      if (i.decidedAt !== void 0 || i.status === "Pending") return i;
      const l = n.get(i.id);
      return l ? { ...i, decidedAt: l } : i;
    });
  }
  return r;
}
function Ws() {
  if (!Ja()) return null;
  try {
    const e = window.localStorage.getItem(It);
    return e ? zs(JSON.parse(e)) : null;
  } catch {
    return null;
  }
}
let fa;
function Zs(e) {
  Ja() &&
    (window.clearTimeout(fa),
    (fa = window.setTimeout(() => {
      try {
        window.localStorage.setItem(It, JSON.stringify({ ...e, version: Ga }));
      } catch {
        Et = !1;
      }
    }, 600)));
}
function ya() {
  try {
    window.localStorage.removeItem(It);
  } catch {}
}
function Ct(e, t) {
  return e[t] ?? [];
}
function Qs(e, t) {
  switch (t.type) {
    case "add": {
      const a = Ct(e, t.collection),
        r = t.item,
        n = t.prepend ? [r, ...a] : [...a, r];
      return { ...e, [t.collection]: n };
    }
    case "update": {
      const r = Ct(e, t.collection).map((n) =>
        n.id === t.id ? { ...n, ...t.patch } : n,
      );
      return { ...e, [t.collection]: r };
    }
    case "remove": {
      const r = Ct(e, t.collection).filter((n) => n.id !== t.id);
      return { ...e, [t.collection]: r };
    }
    case "override":
      return {
        ...e,
        attendanceOverrides: { ...e.attendanceOverrides, [t.key]: t.record },
      };
    case "set":
      return { ...e, ...t.patch };
    case "reset":
      return t.data;
    default:
      return e;
  }
}
function Pl(e) {
  return `₹${Number(e || 0).toLocaleString("en-IN")}`;
}
function wl(e) {
  const t = Math.abs(e);
  return t >= 1e7
    ? `₹${(e / 1e7).toFixed(2)}Cr`
    : t >= 1e5
      ? `₹${(e / 1e5).toFixed(1)}L`
      : t >= 1e3
        ? `₹${(e / 1e3).toFixed(1)}K`
        : `₹${e}`;
}
function Xs(e) {
  return String(e || "?")
    .trim()
    .split(/\s+/)
    .map((t) => t[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
const ga = [
  "var(--teal)",
  "var(--violet)",
  "var(--blue)",
  "var(--orange)",
  "var(--amber)",
  "var(--green)",
];
function en(e) {
  let t = 0;
  const a = String(e || "");
  for (let r = 0; r < a.length; r++) t = (t * 31 + a.charCodeAt(r)) >>> 0;
  return ga[t % ga.length];
}
const tn = {
  Active: "st-approved",
  Completed: "st-approved",
  Approved: "st-approved",
  Accepted: "st-approved",
  Selected: "st-approved",
  Hired: "st-approved",
  Achieved: "st-approved",
  Paid: "st-approved",
  Processed: "st-approved",
  Resolved: "st-approved",
  Outstanding: "st-approved",
  Excellent: "st-approved",
  Verified: "st-approved",
  Signed: "st-approved",
  Published: "st-approved",
  Open: "st-approved",
  Pending: "st-pending",
  Draft: "st-pending",
  Scheduled: "st-pending",
  Sent: "st-pending",
  "In Progress": "st-pending",
  Screening: "st-pending",
  Shortlisted: "st-pending",
  Probation: "st-pending",
  "On Hold": "st-pending",
  Calculated: "st-pending",
  "Partially Achieved": "st-pending",
  "Notice Period": "st-pending",
  Planning: "st-pending",
  Review: "st-pending",
  "Pending Feedback": "st-pending",
  Good: "st-pending",
  Notice: "st-pending",
  Rejected: "st-rejected",
  Terminated: "st-rejected",
  Missed: "st-rejected",
  Overdue: "st-rejected",
  Unsatisfactory: "st-rejected",
  Blocked: "st-rejected",
  Withdrawn: "st-rejected",
  Expired: "st-rejected",
  Interview: "st-info",
  "Technical Round": "st-info",
  "HR Round": "st-info",
  "Offer Sent": "st-info",
  "On Leave": "st-info",
  "Offer Accepted": "st-info",
  Cancelled: "st-cancelled",
  Closed: "st-cancelled",
  "Not Started": "st-muted",
  "To Do": "st-muted",
  Applied: "st-muted",
  Resigned: "st-muted",
  Retired: "st-muted",
  "Needs Improvement": "st-orange",
  Suspended: "st-orange",
  "Clearance Pending": "st-orange",
  "Resignation Submitted": "st-orange",
  "Final Settlement": "st-orange",
  "Offer Declined": "st-rejected",
};
function an(e) {
  return (e && tn[e]) || "st-muted";
}
function El(e, t) {
  return t ? Math.round((e / t) * 100) : 0;
}
function Sl(e) {
  return Math.max(0, Math.min(100, Math.round(e || 0)));
}
function rn(e, t, a = 3) {
  const r = t + 1;
  return { id: `${e}-${String(r).padStart(a, "0")}`, seq: r };
}
function Rl(e, t) {
  const a = e.trim().split(/\s+/),
    r = ((a[0] || "")[0] || "X") + ((a[1] || "")[0] || "X"),
    n = new Date(),
    i = ba(n.getFullYear() % 100);
  return `CY${ba(n.getMonth() + 1)}${i}${r.toUpperCase()}${String(100 + t)}`;
}
function ba(e) {
  return (e < 10 ? "0" : "") + e;
}
const Dl = {
    present: { label: "Present", color: "#22C55E" },
    absent: { label: "Absent", color: "#EF4444" },
    halfday: { label: "Half Day", color: "#F97316" },
    "half-day": { label: "Half Day", color: "#F97316" },
    wfh: { label: "Work From Home", color: "#8B5CF6" },
    leave: { label: "Leave", color: "#F59E0B" },
    "outside-location": { label: "Outside Location", color: "#EF4444" },
  },
  Ml = {
    Pending: "#F59E0B",
    Approved: "#22C55E",
    Rejected: "#EF4444",
    Cancelled: "#94A3B8",
  },
  Ul = {
    "Casual Leave": "#7FD4C1",
    "Sick Leave": "#F59E0B",
    "Paid Leave": "#3B82F6",
    "Unpaid Leave": "#94A3B8",
    "Earned Leave": "#3B82F6",
    "Comp-Off": "#8B5CF6",
    "Bereavement Leave": "#94A3B8",
    "Maternity/Paternity Leave": "#8B5CF6",
    "Work From Home": "#8B5CF6",
  },
  Tl = [
    "Casual Leave",
    "Sick Leave",
    "Paid Leave",
    "Unpaid Leave",
    "Earned Leave",
    "Comp-Off",
    "Bereavement Leave",
    "Maternity/Paternity Leave",
    "Work From Home",
  ];
function sn(e, t) {
  return `${e}|${t}`;
}
let Ka = !1;
function va(e) {
  Ka = e;
}
function it(e, t) {
  return e.find((a) => a.date === t) ?? null;
}
function nn(e, t, a) {
  return (
    e.find(
      (r) =>
        r.employeeId === t &&
        r.status !== "Cancelled" &&
        a >= r.from &&
        a <= r.to,
    ) ?? null
  );
}
function Na(e) {
  let t = Math.floor(e / 60);
  const a = Math.round(e % 60),
    r = t >= 12 ? "PM" : "AM";
  return ((t = t % 12), t === 0 && (t = 12), `${K(t)}:${K(a)} ${r}`);
}
function Ie(e) {
  var i;
  const t = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(e.trim());
  if (!t) return null;
  let a = Number(t[1]);
  const r = Number(t[2]),
    n = (i = t[3]) == null ? void 0 : i.toUpperCase();
  return (
    n === "PM" && a < 12 && (a += 12),
    n === "AM" && a === 12 && (a = 0),
    a > 23 || r > 59 ? null : a * 60 + r
  );
}
function on(e, t) {
  const a = Ie(e),
    r = Ie(t);
  if (a === null || r === null || r <= a) return null;
  const n = r - a;
  return `${Math.floor(n / 60)}h ${K(n % 60)}m`;
}
function ln(e, t) {
  const a = ue(`${e}|${t}`);
  if (a < 0.04) return { status: "absent" };
  if (a < 0.1)
    return {
      status: "halfday",
      checkIn: "09:05 AM",
      checkOut: "01:35 PM",
      workingHours: "4h 30m",
    };
  ue(`${e}|${t}|i`);
  const r = 540 + Math.floor(ue(`${e}|${t}|in`) * 55),
    n = 1070 + Math.floor(ue(`${e}|${t}|out`) * 90),
    i = n - r,
    l = {
      status: a < 0.22 ? "wfh" : "present",
      checkIn: Na(r),
      checkOut: Na(n),
      workingHours: `${Math.floor(i / 60)}h ${K(i % 60)}m`,
    };
  return (
    r > 570 && (l.lateBy = `${r - 570} min`),
    n < 1080 && (l.earlyOut = `${1080 - n} min`),
    n > 1125 && (l.overtime = `${n - 1125} min`),
    l
  );
}
function Vt(e, t, a) {
  const r = a.overrides[sn(e, t)];
  if (r) return r;
  const n = oe(t);
  if (Se(n) || it(a.holidays, t) || t >= Ne()) return null;
  const i = nn(a.leaveRequests, e, t);
  return i && i.status === "Approved"
    ? {
        status: i.type === "Work From Home" ? "wfh" : "leave",
        leaveType: i.type,
        approvalStatus: "Approved",
      }
    : Ka
      ? null
      : ln(e, t);
}
function _l(e, t, a) {
  let r = 0,
    n = 0;
  const i = oe(t);
  for (const l = oe(e); l <= i && n < 400; l.setDate(l.getDate() + 1), n++)
    !Se(l) && !it(a, ie(l)) && r++;
  return r;
}
function Al(e, t, a, r) {
  const n = new Date(t, a + 1, 0).getDate();
  let i = 0,
    l = 0,
    u = 0,
    d = 0,
    m = 0,
    b = 0,
    y = 0;
  for (let T = 1; T <= n; T++) {
    const v = `${t}-${K(a + 1)}-${K(T)}`,
      E = oe(v);
    if (Se(E) || it(r.holidays, v) || (b++, v >= Ne())) continue;
    y++;
    const h = Vt(e, v, r);
    h &&
      (h.status === "present"
        ? i++
        : h.status === "absent"
          ? l++
          : h.status === "halfday"
            ? u++
            : h.status === "wfh"
              ? d++
              : h.status === "leave" && m++);
  }
  const N = y - m,
    P = N > 0 ? Math.round(((i + d + u * 0.5) / N) * 100) : null;
  return {
    present: i,
    absent: l,
    half: u,
    wfh: d,
    leave: m,
    working: b,
    elapsed: y,
    pct: P,
  };
}
function jl(e, t, a) {
  const r = [],
    n = [];
  for (const i of e) {
    const l = ie(i);
    let u = 0,
      d = 0;
    for (const m of t) {
      const b = Vt(m.id, l, a);
      b &&
        (b.status === "present"
          ? u++
          : b.status === "halfday"
            ? (u += 0.5)
            : b.status === "wfh" && d++);
    }
    (r.push(Math.round(u)), n.push(d));
  }
  return { present: r, wfh: n };
}
function Hl(e, t, a) {
  let r = 0,
    n = 0;
  for (const i of t) {
    const l = oe(e);
    if (Se(l) || it(a.holidays, e)) continue;
    r++;
    const u = Vt(i.id, e, a);
    u &&
      (u.status === "present"
        ? n++
        : u.status === "halfday"
          ? (n += 0.5)
          : u.status === "wfh" && n++);
  }
  return r ? Math.round((n / r) * 100) : null;
}
const Ca = 200,
  ka = 1600;
function cn(e) {
  const t = Math.round(e * 0.5),
    a = Math.round(e * 0.2),
    r = Math.max(0, e - t - a - ka);
  return { basic: t, hra: a, conv: ka, special: r, gross: e };
}
function Il(e, t) {
  const a = cn(e.salary),
    r = (t == null ? void 0 : t.bonus) ?? 0,
    n = (t == null ? void 0 : t.otherDed) ?? 0,
    i = a.gross + r,
    l = Ca + n;
  return {
    empId: e.id,
    basic: a.basic,
    hra: a.hra,
    conv: a.conv,
    special: a.special,
    bonus: r,
    gross: i,
    pt: Ca,
    otherDed: n,
    ded: l,
    net: i - l,
    payStatus: "Pending",
  };
}
function Vl(e) {
  const [t, a] = e.split("-").map(Number);
  return !t || !a ? e : `${gs[a - 1]} ${t}`;
}
function un() {
  return Ne().slice(0, 7);
}
function dn(e, t) {
  const [a, r] = e.split("-").map(Number),
    n = new Date(a, r - 1 + t, 1);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
}
function mn(e) {
  const [t, a] = e.split("-").map(Number);
  return ie(new Date(t, a, 0));
}
function Ol(e) {
  const t = [];
  let a = un();
  for (let r = 0; r < e; r++) (t.push(a), (a = dn(a, -1)));
  return t;
}
function O(e) {
  if (!e) return "";
  const t = new Date(String(e));
  return Number.isNaN(t.getTime())
    ? String(e).slice(0, 10)
    : t.toISOString().slice(0, 10);
}
function pn(e) {
  if (!e) return "";
  const t = new Date(String(e));
  return Number.isNaN(t.getTime())
    ? String(e)
    : `${K(t.getHours())}:${K(t.getMinutes())}`;
}
function xa(e) {
  const t = Ie(e);
  if (t === null) return e;
  let a = Math.floor(t / 60);
  const r = t % 60,
    n = a >= 12 ? "PM" : "AM";
  return ((a = a % 12), a === 0 && (a = 12), `${K(a)}:${K(r)} ${n}`);
}
function hn(e) {
  if (!e) return "";
  const t = new Date(String(e)).getTime();
  if (Number.isNaN(t)) return "";
  const a = Math.max(0, Math.round((Date.now() - t) / 6e4));
  if (a < 1) return "just now";
  if (a < 60) return `${a}m ago`;
  const r = Math.round(a / 60);
  if (r < 24) return `${r}h ago`;
  const n = Math.round(r / 24);
  return n < 30 ? `${n}d ago` : O(e);
}
const St = (e) => e != null && e !== "";
function fn(e) {
  const t =
    e.status === "Probation"
      ? "Probation"
      : e.status === "On Leave"
        ? "On Leave"
        : e.status === "Exited" || e.status === "Resigned"
          ? "Resigned"
          : e.status === "Terminated"
            ? "Terminated"
            : "Active";
  return {
    id: e.employeeId || String(e._id || ""),
    name: e.fullName || "",
    email: e.email || "",
    phone: e.phone || "",
    gender:
      e.gender === "Female" ? "Female" : e.gender === "Male" ? "Male" : "Other",
    dob: "",
    dept: e.department || "",
    departmentId: e.departmentId || void 0,
    designation: e.designation || "",
    designationId: e.designationId || void 0,
    manager: e.manager || null,
    location: e.location || "",
    employmentType: ["Full-time", "Part-time", "Contract", "Intern"].includes(
      e.employmentType,
    )
      ? e.employmentType
      : "Full-time",
    joining: O(e.joiningDate),
    status: t,
    probation: e.status === "Probation",
    experience: "",
    salary: Number(e.salary || 0),
    grade: e.grade || "",
    bloodGroup: e.bloodGroup || void 0,
    emergency: e.emergencyContact || void 0,
    address: e.address || void 0,
    userId: e.userId || void 0,
    accountStatus: e.accountStatus || void 0,
    mustChangePassword: e.mustChangePassword === !0,
    role: e.role || void 0,
  };
}
function yn(e) {
  return Array.from(new Set(e.map((a) => a.dept).filter(Boolean)))
    .sort()
    .map((a, r) => ({
      id: `DEP-${r + 1}`,
      name: a,
      head: null,
      budget: "",
      active: !0,
    }));
}
function gn(e, t) {
  const a = new Map(t.map((n) => [n.name, n.id])),
    r = new Map();
  for (const n of e) {
    if (!n.dept || !n.designation) continue;
    const i = `${n.dept}|${n.designation}`;
    r.has(i) ||
      r.set(i, {
        id: `DSG-${r.size + 1}`,
        title: n.designation,
        deptId: a.get(n.dept) || "",
        min: "",
        max: "",
      });
  }
  return Array.from(r.values());
}
function qa(e) {
  return {
    id: String(e._id || e.id || e.departmentId || ""),
    name: e.name || "",
    head: e.headUserId || e.head || null,
    budget: e.budget || "",
    active: e.isActive !== !1,
    description: e.description || "",
  };
}
function za(e) {
  return {
    id: String(e._id || e.id || ""),
    title: e.name || e.title || "",
    deptId: String(e.departmentId || e.department || ""),
    min: e.min || "",
    max: e.max || "",
    description: e.description || "",
    active: e.isActive !== !1,
  };
}
function bn(e) {
  var t;
  return {
    id: String(e._id),
    employeeId: ((t = e.employee) == null ? void 0 : t.employeeId) || "",
    type: e.type || "",
    from: O(e.from),
    to: O(e.to),
    days: Number(e.days || 0),
    halfDay: !!e.halfDay,
    reason: e.reason || "",
    appliedOn: O(e.appliedOn || e.createdAt),
    status: e.status || "Pending",
    managerNote: e.managerNote || "",
    approvalAuthority: e.approvalAuthority || "Manager",
    decidedAt:
      (e.status && e.status !== "Pending" && (e.updatedAt || e.decidedAt)) ||
      null,
  };
}
const vn = ["Casual Leave", "Sick Leave", "Earned Leave", "Unpaid Leave"];
function Nn(e) {
  return vn.includes(e)
    ? e
    : e === "Paid Leave"
      ? "Earned Leave"
      : e === "Comp-Off" ||
          e === "Bereavement Leave" ||
          e === "Maternity/Paternity Leave"
        ? "Unpaid Leave"
        : "Casual Leave";
}
function Cn(e) {
  var i;
  const t = (i = e.employee) == null ? void 0 : i.employeeId;
  if (!t || !e.date) return null;
  const a = { status: e.status || "present" };
  (St(e.checkIn) && (a.checkIn = xa(String(e.checkIn))),
    St(e.checkOut) && (a.checkOut = xa(String(e.checkOut))),
    a.checkIn &&
      a.checkOut &&
      (a.workingHours = on(a.checkIn, a.checkOut) || void 0));
  const r = a.checkIn ? Ie(a.checkIn) : null,
    n = a.checkOut ? Ie(a.checkOut) : null;
  return (
    r !== null && r > 570 && (a.lateBy = `${r - 570} min`),
    n !== null && n < 1080 && (a.earlyOut = `${1080 - n} min`),
    n !== null && n > 1125 && (a.overtime = `${n - 1125} min`),
    e.status === "leave" && e.note && (a.leaveType = String(e.note)),
    { key: `${t}|${e.date}`, record: a }
  );
}
function kn(e) {
  var u;
  const t = e.deductions || {},
    a = Number(t.pf || 0),
    r = Number(t.tds || 0),
    n = Number(t.esi || 0),
    i = Number(t.other || 0),
    l = a + r + n + i;
  return {
    empId: ((u = e.employee) == null ? void 0 : u.employeeId) || "",
    basic: 0,
    hra: 0,
    conv: 0,
    special: 0,
    bonus: 0,
    gross: Number(e.gross || 0),
    pt: 0,
    otherDed: i,
    ded: l,
    net: Number(e.net || 0),
    payStatus:
      e.status === "Processed" || e.status === "Paid" ? "Paid" : "Pending",
    txnRef: e.utr || e.transactionId || e.reference || void 0,
    officialId: String(e._id),
    officialStatus: e.status || "Draft",
    payDate: St(e.payDate) ? O(e.payDate) : void 0,
    pf: a,
    tds: r,
    esi: n,
  };
}
function xn(e) {
  const t = new Map();
  for (const a of e) {
    const r = a.period;
    if (!r) continue;
    const n = t.get(r);
    n ? n.push(a) : t.set(r, [a]);
  }
  return Array.from(t.entries())
    .sort((a, r) => (a[0] < r[0] ? 1 : -1))
    .map(([a, r]) => {
      const n = r.map((u) => String(u.status || "Draft")),
        i = n.some((u) => u === "Draft")
          ? "Draft"
          : n.every((u) => u === "Processed" || u === "Paid")
            ? "Processed"
            : "Approved",
        l = r
          .map((u) => u.payDate)
          .filter(Boolean)
          .map(O)
          .sort();
      return {
        id: `RUN-${a}`,
        period: a,
        status: i,
        rows: r.map(kn),
        payDate: l[l.length - 1] || mn(a),
        source: "api",
      };
    });
}
const Pn = {
  1: "Needs Improvement",
  2: "Below Expectations",
  3: "Meets Expectations",
  4: "Exceeds Expectations",
  5: "Outstanding",
};
function Wa(e, t) {
  if (typeof e == "number" && e >= 1 && e <= 5) return Math.round(e);
  const a = Number(t);
  if (t !== void 0 && !Number.isNaN(a) && a >= 1 && a <= 5)
    return Math.round(a);
  const r = [
      ["outstanding", 5],
      ["exceed", 4],
      ["meet", 3],
      ["below", 2],
      ["needs", 1],
    ],
    n = String(e || "").toLowerCase();
  for (const [i, l] of r) if (n.includes(i)) return l;
  return 3;
}
function wn(e) {
  var a, r;
  const t = Number(e.rating || 0);
  return {
    id: String(e._id),
    employeeId: ((a = e.employee) == null ? void 0 : a.employeeId) || "",
    cycle: e.cycle || "",
    period: e.cycle || "",
    score: t,
    rating: Pn[t] || "",
    manager: ((r = e.reviewedBy) == null ? void 0 : r.fullName) || "",
    date: O(e.updatedAt || e.createdAt),
    comments: e.managerFeedback || "",
  };
}
function En(e) {
  var a;
  const t = [];
  for (const r of e) {
    const n = ((a = r.employee) == null ? void 0 : a.employeeId) || "";
    (r.goals || []).forEach((i, l) => {
      var m;
      const u = Number(String(i.target ?? "").replace(/[^\d.]/g, "")),
        d = Number(String(i.achieved ?? "").replace(/[^\d.]/g, ""));
      t.push({
        id: `${r._id}:${l}`,
        employeeId: n,
        dept: ((m = r.employee) == null ? void 0 : m.department) || "",
        name: i.title || `Goal ${l + 1}`,
        kpi: i.title || "",
        target: Number.isFinite(u) ? u : 0,
        achieved: Number.isFinite(d) ? d : 0,
        unit: "",
        start: "",
        end: "",
        weightage: Number(i.weightage || 0),
        status: i.status || "In Progress",
      });
    });
  }
  return t;
}
function Sn(e) {
  var a, r;
  const t =
    e.status === "Active"
      ? "Active"
      : e.status === "On Hold"
        ? "On Hold"
        : e.status === "Completed"
          ? "Completed"
          : "Planning";
  return {
    id: String(e._id),
    name: e.name || "",
    client: "",
    dept: ((a = e.manager) == null ? void 0 : a.department) || "",
    manager: ((r = e.manager) == null ? void 0 : r.employeeId) || "",
    start: O(e.startDate),
    end: O(e.endDate),
    budget: "",
    priority: "Medium",
    status: t,
    progress: Number(e.progress || 0),
    members: (e.members || [])
      .map((n) => (n == null ? void 0 : n.employeeId) || "")
      .filter(Boolean),
    description: e.description || "",
  };
}
function Rn(e) {
  return e === "In Progress"
    ? "In Progress"
    : e === "Done" || e === "Completed"
      ? "Completed"
      : "To Do";
}
function Za(e) {
  return e === "In Progress" || e === "Review"
    ? "In Progress"
    : e === "Completed"
      ? "Done"
      : "To Do";
}
function Dn(e) {
  return (e.tasks || []).map((t, a) => {
    var r;
    return {
      id: String(t._id || `${e._id}:${a}`),
      title: t.title || "",
      projectId: String(e._id),
      assignee: ((r = t.assignee) == null ? void 0 : r.employeeId) || "",
      assignedBy: "",
      priority: "Medium",
      start: "",
      due: O(t.due),
      status: Rn(String(t.status || "To Do")),
      progress:
        t.status === "Done" || t.status === "Completed"
          ? 100
          : t.status === "In Progress"
            ? 50
            : 0,
      est: 0,
      actual: 0,
    };
  });
}
function Mn(e) {
  var a;
  const t =
    e.status === "Open"
      ? "Open"
      : e.status === "On Hold"
        ? "On Hold"
        : e.status === "Closed"
          ? "Closed"
          : "Open";
  return {
    id: String(e._id),
    title: e.title || "",
    dept: e.department || "",
    designation: e.title || "",
    location: e.location || "",
    employmentType: "Full-time",
    workMode: "On-site",
    experience: "",
    qualification: "",
    skills: "",
    salMin: "",
    salMax: "",
    vacancies: Number(e.openings || 1),
    deadline: "",
    recruiter: ((a = e.createdBy) == null ? void 0 : a.fullName) || "",
    description: e.description || "",
    status: t,
  };
}
function Un(e) {
  return e === "Screening"
    ? "Screening"
    : e === "Interview"
      ? "Interview"
      : e === "Offer"
        ? "Offer Sent"
        : e === "Selected"
          ? "Selected"
          : e === "Rejected"
            ? "Rejected"
            : "Applied";
}
function Tn(e) {
  return e === "Screening" || e === "Shortlisted"
    ? "Screening"
    : e === "Interview" || e === "Technical Round" || e === "HR Round"
      ? "Interview"
      : e === "Offer Sent" || e === "Offer Accepted"
        ? "Offer"
        : e === "Selected" || e === "Hired"
          ? "Selected"
          : e === "Rejected"
            ? "Rejected"
            : "Applied";
}
function _n(e) {
  const t = [];
  for (const a of e)
    (a.candidates || []).forEach((r, n) => {
      t.push({
        id: `${a._id}:${n}`,
        name: r.name || "",
        email: r.email || "",
        phone: "",
        location: "",
        qualification: "",
        experience: "",
        skills: "",
        jobId: String(a._id),
        applied: "",
        recruiter: "",
        source: r.source || "",
        stage: Un(String(r.stage || "Applied")),
        notes: "",
      });
    });
  return t;
}
function An(e) {
  var t;
  return {
    id: String(e._id),
    name: e.title || e.originalName || "Document",
    type: e.category || "Other",
    owner: ((t = e.owner) == null ? void 0 : t.employeeId) ?? null,
    uploaded: O(e.createdAt),
    status: e.verified ? "Verified" : "Pending",
    mimeType: typeof e.mimeType == "string" && e.mimeType ? e.mimeType : void 0,
    size: typeof e.size == "number" ? e.size : void 0,
    uploadStatus:
      e.uploadStatus === "missing" || e.uploadStatus === "deleted"
        ? e.uploadStatus
        : "active",
    referenceId:
      typeof e.referenceId == "string" && e.referenceId
        ? e.referenceId
        : void 0,
  };
}
function jn(e) {
  var t;
  return {
    id: String(e._id),
    title: e.title || "",
    body: e.body || "",
    author: ((t = e.author) == null ? void 0 : t.fullName) || "HR",
    date: O(e.publishedAt || e.createdAt),
    pinned: !!e.pinned,
  };
}
function Hn(e) {
  var a;
  const t =
    e.status === "In Progress"
      ? "In Progress"
      : e.status === "Resolved" || e.status === "Closed"
        ? "Resolved"
        : "Open";
  return {
    id: String(e._id),
    subject: e.subject || "",
    category: e.category || "Other",
    message: e.description || "",
    by: ((a = e.raisedBy) == null ? void 0 : a.fullName) || "",
    date: O(e.createdAt),
    status: t,
  };
}
function In(e) {
  var r;
  const t = e.clearance || [],
    a = t.length > 0 && t.every((n) => n.done);
  return {
    id: String(e._id),
    employeeId: ((r = e.employee) == null ? void 0 : r.employeeId) || "",
    resignationDate: O(e.createdAt),
    lastDay: O(e.lastWorkingDate),
    reason: e.reason || "",
    noticePeriod: "",
    assetReturn: "Pending",
    clearance: a ? "Completed" : "Pending",
    settlement: e.status === "Completed" ? "Processed" : "Pending",
    status: e.status || "Initiated",
  };
}
function Vn(e) {
  const t = {};
  for (const a of e) {
    const r = (a.clearance || [])
      .filter((n) => n.done)
      .map((n) => String(n.item));
    t[String(a._id)] = r;
  }
  return t;
}
function On(e) {
  if (["Initiated", "In Progress", "Cleared", "Completed"].includes(e))
    return e;
  if (e === "Exited") return "Completed";
  if (e === "Pending") return "Initiated";
}
function Ln(e) {
  var t, a;
  return {
    id: String(e._id),
    employeeId: ((t = e.employee) == null ? void 0 : t.employeeId) || "",
    fromDept: e.fromDepartment || "",
    toDept: e.toDepartment || "",
    fromLoc: e.fromLocation || "",
    toLoc: e.toLocation || "",
    effective: O(e.effectiveDate),
    reason: e.reason || "",
    approvedBy: ((a = e.approvedBy) == null ? void 0 : a.fullName) || "",
  };
}
function $n(e) {
  var t, a;
  return {
    id: String(e._id),
    employeeId: ((t = e.employee) == null ? void 0 : t.employeeId) || "",
    from: e.fromDesignation || e.fromDepartment || "",
    to: e.toDesignation || e.toDepartment || "",
    effective: O(e.effectiveDate),
    prevSalary: 0,
    newSalary: 0,
    reason: e.reason || "",
    approvedBy: ((a = e.approvedBy) == null ? void 0 : a.fullName) || "",
  };
}
function Yn(e) {
  var a, r, n, i;
  const t =
    e.status === "COMPLETED"
      ? "Completed"
      : e.status === "IN_PROGRESS"
        ? "In Progress"
        : e.status === "OVERDUE"
          ? "Overdue"
          : "Scheduled";
  return {
    id: String(e._id),
    name: ((a = e.training) == null ? void 0 : a.title) || "Training",
    employeeId: ((r = e.employee) == null ? void 0 : r.employeeId) || "",
    trainer: ((n = e.assignedBy) == null ? void 0 : n.fullName) || "",
    dept: ((i = e.employee) == null ? void 0 : i.department) || "",
    start: "",
    end: O(e.dueDate),
    status: t,
    completion:
      e.status === "COMPLETED" ? 100 : e.status === "IN_PROGRESS" ? 50 : 0,
    certification: e.certificateFileKey ? "Uploaded" : "",
  };
}
function Bn(e) {
  return {
    id: String(e._id),
    text: e.message || e.title || "",
    time: hn(e.createdAt),
    read: !!e.read,
  };
}
function Fn(e) {
  return {
    id: String(e._id),
    action: e.action || "",
    user: e.actorName || "",
    date: O(e.createdAt),
    time: pn(e.createdAt),
    record: e.targetId ? String(e.targetId) : e.description || "",
  };
}
function Gn(e) {
  return !e || !e.gps || e.gps.latitude === void 0 || e.gps.latitude === null
    ? null
    : {
        id: `SESS-${e.id || e._id}`,
        kind: "login",
        ref: String(e.id || e._id || ""),
        employeeId: e.employeeId || null,
        email: "",
        lat: Number(e.gps.latitude),
        lng: Number(e.gps.longitude),
        accuracy: Number(e.gps.accuracy || 0),
        capturedAt: e.gps.capturedAt
          ? new Date(e.gps.capturedAt).toISOString()
          : "",
      };
}
function Jn(e, t, a, r) {
  const n = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ],
    i = new Date().toISOString().slice(0, 10),
    l = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10),
    u = (m) => {
      var b;
      return ((b = t.find((y) => y.id === m)) == null ? void 0 : b.name) || m;
    },
    d = [];
  for (const m of r)
    m.date >= i &&
      m.date <= l &&
      d.push({
        day: m.date.slice(8, 10),
        month: n[Number(m.date.slice(5, 7)) - 1],
        title: m.name,
        detail: "Company holiday",
      });
  for (const m of e)
    m.status === "Approved" &&
      m.to >= i &&
      m.from <= l &&
      d.push({
        day: m.from.slice(8, 10),
        month: n[Number(m.from.slice(5, 7)) - 1],
        title: `${u(m.employeeId)} on leave`,
        detail: `${m.type} · ${m.from}${m.to !== m.from ? ` → ${m.to}` : ""}`,
      });
  for (const m of a)
    m.end &&
      m.end >= i &&
      m.end <= l &&
      m.status !== "Completed" &&
      d.push({
        day: m.end.slice(8, 10),
        month: n[Number(m.end.slice(5, 7)) - 1],
        title: `${m.name} due`,
        detail: "Project end date",
      });
  return d
    .sort((m, b) => (`${m.month}${m.day}` < `${b.month}${b.day}` ? -1 : 1))
    .slice(0, 8);
}
function Kn(e) {
  return [
    { stage: "Applied", color: "#7FD4C1", match: ["Applied"] },
    {
      stage: "Screening",
      color: "#63BBA8",
      match: ["Screening", "Shortlisted"],
    },
    {
      stage: "Interview",
      color: "#509888",
      match: ["Interview", "Technical Round", "HR Round"],
    },
    {
      stage: "Offer",
      color: "#3F7A6E",
      match: ["Offer Sent", "Offer Accepted"],
    },
    { stage: "Joined", color: "#2F5D54", match: ["Selected", "Hired"] },
  ].map((a) => ({
    stage: a.stage,
    color: a.color,
    count: e.filter((r) => r.stage !== "Rejected" && a.match.includes(r.stage))
      .length,
  }));
}
function qn() {
  return Fa.map((e) => ({ ...e }));
}
function zn(e) {
  var t;
  return {
    id: String(e._id),
    title: e.title || "",
    description: e.description || "",
    status: e.status || "To Do",
    priority: e.priority || "Medium",
    startDate: O(e.startDate),
    dueDate: O(e.dueDate),
    completedAt: e.completedAt ? O(e.completedAt) : null,
    assignedTo: (e.assignedTo || [])
      .map((a) => (a == null ? void 0 : a.employeeId) || String(a))
      .filter(Boolean),
    createdBy:
      ((t = e.createdBy) == null ? void 0 : t.employeeId) ||
      String(e.createdBy || ""),
    project: e.project ? String(e.project) : null,
    team: e.team || "",
    tags: e.tags || [],
    estimatedHours: Number(e.estimatedHours || 0),
    actualHours: Number(e.actualHours || 0),
    reminders: (e.reminders || []).map((a) => ({
      sentAt: a.sentAt ? new Date(a.sentAt).toISOString() : "",
      type: a.type || "deadline_approaching",
      sentTo: (a.sentTo || []).map((r) => String(r)),
    })),
    history: (e.history || []).map((a) => {
      var r;
      return {
        id: String(a._id || ""),
        action: a.action || "",
        performedBy:
          ((r = a.performedBy) == null ? void 0 : r.fullName) ||
          String(a.performedBy || ""),
        performedAt: a.performedAt ? new Date(a.performedAt).toISOString() : "",
        details: a.details || "",
        field: a.field || "",
        oldValue: a.oldValue || "",
        newValue: a.newValue || "",
      };
    }),
    deletedAt: e.deletedAt ? O(e.deletedAt) : null,
    deletedBy: e.deletedBy ? String(e.deletedBy) : null,
    createdAt: e.createdAt ? new Date(e.createdAt).toISOString() : "",
    updatedAt: e.updatedAt ? new Date(e.updatedAt).toISOString() : "",
  };
}
function Wn(e, t) {
  if (!e) return !1;
  const r =
    {
      SUPER_ADMIN: ["*"],
      ADMIN: [
        "employees:*",
        "leaves:*",
        "attendance:*",
        "payroll:*",
        "hiring:*",
        "performance:*",
        "projects:*",
        "documents:*",
        "notices:*",
        "helpdesk:*",
        "offboarding:*",
        "reports:read",
        "analytics:read",
        "audit:read",
        "dailyReports:*",
        "notifications:*",
        "requirements:*",
        "transfers:*",
        "payslipRequests:*",
        "tasks:read",
        "tasks:write",
        "tasks:approve",
      ],
      HR: [
        "employees:read",
        "employees:write",
        "employees:delete",
        "leaves:read",
        "leaves:write",
        "leaves:approve",
        "attendance:read",
        "attendance:write",
        "attendance:settings",
        "payroll:read",
        "payroll:write",
        "hiring:read",
        "hiring:write",
        "hiring:delete",
        "performance:read",
        "performance:write",
        "projects:read",
        "projects:write",
        "documents:read",
        "documents:write",
        "documents:delete",
        "documents:verify",
        "notices:read",
        "notices:write",
        "notices:delete",
        "helpdesk:read",
        "helpdesk:write",
        "helpdesk:manage",
        "offboarding:read",
        "offboarding:write",
        "users:read",
        "reports:read",
        "analytics:read",
        "audit:read",
        "dailyReports:read",
        "dailyReports:write",
        "dailyReports:approve",
        "notifications:read",
        "requirements:*",
        "transfers:*",
        "payslipRequests:read",
        "payslipRequests:create",
        "payslipRequests:review",
        "tasks:read",
        "tasks:write",
      ],
      MANAGER: [
        "employees:read",
        "employees:update",
        "leaves:read",
        "leaves:approve",
        "attendance:read",
        "performance:read",
        "performance:write",
        "projects:read",
        "projects:write",
        "documents:read",
        "notices:read",
        "notices:write",
        "helpdesk:read",
        "helpdesk:write",
        "helpdesk:manage",
        "reports:read",
        "analytics:read",
        "dailyReports:read",
        "dailyReports:write",
        "dailyReports:approve",
        "notifications:read",
        "requirements:read",
        "requirements:write",
        "requirements:read_own",
        "requirements:write_own",
        "payslipRequests:read",
        "payslipRequests:create",
        "payslipRequests:review",
        "tasks:read",
        "tasks:write",
        "tasks:approve",
        "leaves:read_own",
        "leaves:write_own",
        "attendance:read_own",
        "payroll:read_own",
        "employees:read_own",
        "performance:read_own",
        "projects:read_own",
        "documents:read_own",
        "documents:write_own",
        "helpdesk:write_own",
        "dailyReports:read_own",
        "dailyReports:write_own",
        "notifications:read_own",
        "payslipRequests:read_own",
        "payslipRequests:create_own",
        "transfers:approve",
        "transfers:reject",
        "transfers:read",
        "offboarding:read",
        "trainingAssignments:read",
      ],
      EMPLOYEE: [
        "employees:read_own",
        "leaves:read_own",
        "leaves:write_own",
        "attendance:read_own",
        "payroll:read_own",
        "performance:read_own",
        "projects:read_own",
        "documents:read_own",
        "documents:write_own",
        "notices:read",
        "helpdesk:read_own",
        "helpdesk:write_own",
        "dailyReports:read_own",
        "dailyReports:write_own",
        "notifications:read_own",
        "payslipRequests:read_own",
        "payslipRequests:create_own",
        "tasks:read_own",
        "tasks:write_own",
      ],
    }[e] || [];
  if (r.includes("*") || r.includes(t)) return !0;
  const n = t.split(":")[0];
  return r.includes(`${n}:*`);
}
let L = null,
  Q = null;
function Zn(e) {
  Q = e;
}
function Pa(e) {
  ((L = e),
    e ||
      ((Ve = []),
      (Rt = []),
      (Dt = []),
      (je = []),
      (be = []),
      (Ee = []),
      (Qe = [])));
}
function qe() {
  return !!L;
}
let Ve = [],
  Rt = [],
  Dt = [],
  je = [],
  be = [],
  Ee = [],
  Qe = [];
function Ye(e) {
  if (!e) return null;
  const t = Ve.find((a) => a.employeeId === e);
  return t ? String(t._id) : null;
}
function ye(e) {
  const t = Ye(e);
  if (!t)
    throw new Error(
      `Employee ${e || "(unknown)"} is not in your server scope.`,
    );
  return t;
}
function Qn(e) {
  return (e || []).map((t) => Ye(t)).filter((t) => !!t);
}
async function Xn() {
  var n, i;
  const e = await J("/api/employees");
  Ve = e.employees || [];
  const t = Ve.map(fn),
    a = (n = e.departments) != null && n.length ? e.departments.map(qa) : yn(t),
    r =
      (i = e.designations) != null && i.length
        ? e.designations.map(za)
        : gn(t, a);
  return { employees: t, departments: a, designations: r };
}
async function ei() {
  return {
    departments: ((await J("/api/departments")).departments || []).map(qa),
  };
}
async function ti() {
  return {
    designations: ((await J("/api/designations")).designations || []).map(za),
  };
}
async function ai() {
  var r, n, i;
  const [e, t] = await Promise.all([
    J("/api/leaves"),
    ve("/api/leaves/balance"),
  ]);
  Rt = e.leaves || [];
  const a = { leaveRequests: Rt.map(bn) };
  if (t) {
    const l = (d) => t.balances.find((m) => m.type === d),
      u = (d) => t.balances.reduce((m, b) => m + Number(b[d] || 0), 0);
    a.leaveBalance = {
      total: u("total"),
      used: u("used"),
      casual: Number(
        ((r = l("Casual Leave")) == null ? void 0 : r.remaining) || 0,
      ),
      sick: Number(((n = l("Sick Leave")) == null ? void 0 : n.remaining) || 0),
      paidEarned: Number(
        ((i = l("Earned Leave")) == null ? void 0 : i.remaining) || 0,
      ),
    };
  }
  return a;
}
async function ri() {
  const e = await J("/api/attendance"),
    t = {};
  for (const a of e.attendance || []) {
    const r = Cn(a);
    r && (t[r.key] = r.record);
  }
  return { attendanceOverrides: t };
}
async function si() {
  return (
    (Dt = (await J("/api/payroll")).payroll || []),
    { payrollRuns: xn(Dt) }
  );
}
async function ni() {
  return (
    (je = (await J("/api/performance")).performance || []),
    { reviews: je.map(wn), targets: En(je) }
  );
}
async function ii() {
  return (
    (be = (await J("/api/projects")).projects || []),
    { projects: be.map(Sn), tasks: be.flatMap((t) => Dn(t)) }
  );
}
async function oi() {
  const e = await ve("/api/hiring");
  return e
    ? ((Ee = e.hiring || []), { jobs: Ee.map(Mn), candidates: _n(Ee) })
    : {};
}
async function li() {
  return { announcements: ((await J("/api/notices")).notices || []).map(jn) };
}
async function ci() {
  return { tickets: ((await J("/api/helpdesk")).tickets || []).map(Hn) };
}
async function ui() {
  return { documents: ((await J("/api/documents")).documents || []).map(An) };
}
async function Ll(e) {
  const t = new FormData();
  (t.append("file", e.file),
    t.append("title", (e.title || e.file.name).slice(0, 200)),
    t.append("category", e.category),
    e.ownerEmployeeId && t.append("owner", ye(e.ownerEmployeeId)),
    e.visibility && t.append("visibility", e.visibility),
    await hs("POST", "/api/documents", t),
    await me(["documents"]));
}
async function $l(e) {
  (await x("PUT", `/api/documents/${encodeURIComponent(e)}/verify`),
    await me(["documents"]));
}
async function di() {
  const t = (await J("/api/offboarding")).offboarding || [];
  return { exits: t.map(In), exitChecklists: Vn(t) };
}
async function mi() {
  const e = await ve("/api/transfers");
  if (!e) return {};
  Qe = e.transfers || [];
  const t = Qe.filter((r) => r.type === "Promotion"),
    a = Qe.filter((r) => r.type !== "Promotion");
  return { promotions: t.map($n), transfers: a.map(Ln) };
}
async function pi() {
  const e = await ve("/api/training/assignments");
  return e ? { training: (e.assignments || []).map(Yn) } : {};
}
async function hi() {
  return {
    notifications: (
      (await J("/api/notifications?limit=50")).notifications || []
    ).map(Bn),
  };
}
async function fi() {
  const e = await ve("/api/sessions");
  return e
    ? { locationLog: (e.sessions || []).map((a) => Gn(a)).filter((a) => !!a) }
    : {};
}
async function yi() {
  const e = await ve("/api/audit");
  return e ? { audit: (e.logs || []).map(Fn) } : {};
}
async function gi() {
  const e = await ve("/api/team-tasks");
  return e ? { teamTasks: (e.tasks || []).map(zn) } : {};
}
const Qa = {
  employees: Xn,
  departments: ei,
  designations: ti,
  leaves: ai,
  attendance: ri,
  payroll: si,
  performance: ni,
  projects: ii,
  hiring: oi,
  notices: li,
  helpdesk: ci,
  documents: ui,
  offboarding: di,
  transfers: mi,
  training: pi,
  notifications: hi,
  sessions: fi,
  audit: yi,
  teamTasks: gi,
};
function Xa(e) {
  return {
    employees: [],
    departments: [],
    designations: [],
    jobs: [],
    candidates: [],
    interviews: [],
    offers: [],
    onboarding: [],
    projects: [],
    tasks: [],
    teamTasks: [],
    targets: [],
    reviews: [],
    training: [],
    promotions: [],
    transfers: [],
    exits: [],
    exitChecklists: {},
    documents: [],
    announcements: [],
    tickets: [],
    leaveRequests: [],
    leaveBalance: { total: 0, used: 0, casual: 0, sick: 0, paidEarned: 0 },
    attendanceOverrides: {},
    locationLog: [],
    payrollRuns: [],
    notifications: [],
    audit: [],
    events: [],
    funnel: [],
    currentUserId: e || "",
  };
}
function bi() {
  const e = L == null ? void 0 : L.role,
    t = [
      "employees",
      "departments",
      "designations",
      "leaves",
      "attendance",
      "payroll",
      "performance",
      "projects",
      "notices",
      "helpdesk",
      "documents",
      "offboarding",
      "transfers",
      "notifications",
      "sessions",
      "teamTasks",
    ];
  return (
    e && Wn(e, "trainingAssignments:read") && t.push("training"),
    (e === "HR" || e === "ADMIN" || e === "SUPER_ADMIN") &&
      t.push("hiring", "audit"),
    t
  );
}
function er(e, t) {
  const a = { ...e },
    r = a.employees ?? t.employees,
    n = a.leaveRequests ?? t.leaveRequests,
    i = a.projects ?? t.projects,
    l = a.candidates ?? t.candidates;
  return (
    (a.employees || a.leaveRequests || a.projects) &&
      (a.events = Jn(n, r, i, qn())),
    (a.candidates || a.employees) && (a.funnel = Kn(l)),
    L != null && L.employeeId && (a.currentUserId = L.employeeId),
    a
  );
}
async function vi() {
  const e = bi(),
    t = await Promise.allSettled(e.map((n) => Qa[n]())),
    a = {};
  for (const n of t) n.status === "fulfilled" && Object.assign(a, n.value);
  const r = Q == null ? void 0 : Q.getData();
  return er(a, r ?? { ...Xa((L == null ? void 0 : L.employeeId) ?? null) });
}
async function me(e) {
  Oa();
  const t = Array.from(new Set(e)),
    a = await Promise.allSettled(t.map((l) => Qa[l]())),
    r = {};
  for (const l of a) l.status === "fulfilled" && Object.assign(r, l.value);
  const n = Q == null ? void 0 : Q.getData();
  if (!n) return;
  const i = er(r, n);
  Q == null || Q.dispatch({ type: "set", patch: i });
}
function Ni() {
  return Ve.filter((e) =>
    ["Active", "Probation", "On Leave"].includes(String(e.status || "Active")),
  );
}
async function Yl(e, t) {
  const a = Ni();
  if (!a.length)
    throw new Error("No employees on the pay register are in your scope.");
  let r = 0,
    n = "";
  for (const i of a)
    try {
      (await x("POST", "/api/payroll/generate", {
        employee: String(i._id),
        period: e,
        regenerate: t,
      }),
        (r += 1));
    } catch (l) {
      n || (n = At(l));
    }
  if (r === 0)
    throw new Error(n || "No payslips could be drafted for this period.");
  return (await me(["payroll"]), { created: r, skipped: a.length - r });
}
async function Bl(e) {
  if (!e.length) throw new Error("Nothing to approve in this run.");
  for (const t of e)
    await x("PUT", `/api/payroll/${t}`, { status: "Approved" });
  return (await me(["payroll"]), e.length);
}
async function Fl(e, t) {
  if (!e.length) throw new Error("Nothing to process in this run.");
  for (const a of e)
    await x("PUT", `/api/payroll/${a}`, { status: "Processed", payDate: t });
  return (await me(["payroll"]), e.length);
}
async function Gl(e, t) {
  (await x("PUT", `/api/payroll/${e}`, t), await me(["payroll"]));
}
const tr = {
    employees: ["employees"],
    departments: ["departments"],
    designations: ["designations"],
    leaveRequests: ["leaves"],
    announcements: ["notices"],
    tickets: ["helpdesk"],
    jobs: ["hiring"],
    candidates: ["hiring"],
    projects: ["projects"],
    tasks: ["projects"],
    teamTasks: ["teamTasks"],
    targets: ["performance"],
    reviews: ["performance"],
    promotions: ["transfers"],
    transfers: ["transfers"],
    exits: ["offboarding"],
    documents: ["documents"],
    payrollRuns: ["payroll"],
  },
  Ot = new Set(["interviews", "offers", "onboarding"]),
  ar = new Set([]),
  Ci = [
    {
      match: (e) => e.type === "add" && e.collection === "documents",
      message:
        "Use the “Upload document” button — documents need a file, and this quick-add form only stores metadata.",
    },
    {
      match: (e) => e.type === "update" && e.collection === "documents",
      message:
        "Use the row’s Verify action — server documents do not accept free-form edits.",
    },
    {
      match: (e) => e.type === "add" && e.collection === "targets",
      message:
        "KPI targets live inside performance reviews on the server — add goals from a review record instead.",
    },
    {
      match: (e) =>
        (e.type === "add" || e.type === "update") &&
        e.collection === "training",
      message:
        "Training records are assigned by the server — this edit is not available yet.",
    },
    {
      match: (e) =>
        (e.type === "add" || e.type === "update") &&
        e.collection === "payrollRuns",
      message:
        "Payroll runs are derived from official payslips — use the payslip actions instead.",
    },
    {
      match: (e) => e.type === "remove" && e.collection === "payrollRuns",
      message: "Deleting payroll history is not available on the server.",
    },
    {
      match: (e) =>
        e.type === "update" &&
        e.collection === "exits" &&
        ("assetReturn" in e.patch || "settlement" in e.patch),
      message:
        "Asset-return and settlement tracking are not stored by the server yet.",
    },
  ];
function ki(e) {
  for (const t of Ci) if (t.match(e)) return t.message;
  if (e.type === "override") {
    const [t] = e.key.split("|");
    if (t && L != null && L.employeeId && t !== L.employeeId)
      return "Only your own attendance can be recorded from this portal.";
    if (!Ye(t)) return "Your employee record is not linked to this account.";
  }
  return null;
}
function rr(e) {
  return (e.type === "add" || e.type === "update") && ar.has(e.collection)
    ? "Departments and designations are browser-local configuration — the server has no API for them yet."
    : e.type === "set" && e.patch.holidays
      ? "The holiday calendar is browser-local configuration — the server has no holidays API yet."
      : null;
}
function xi(e) {
  switch (e.type) {
    case "add":
    case "update":
    case "remove":
      return e.collection in tr || Ot.has(e.collection) || ar.has(e.collection);
    case "override":
      return !0;
    case "set":
      return Object.keys(e.patch).some(
        (a) => a === "notifications" || a === "exitChecklists" || a === "audit",
      );
    case "reset":
      return !1;
  }
}
const Pi = {
    name: "fullName",
    dept: "department",
    joining: "joiningDate",
    emergency: "emergencyContact",
  },
  wi = new Set([
    "employeeId",
    "fullName",
    "email",
    "phone",
    "gender",
    "department",
    "departmentId",
    "designation",
    "designationId",
    "manager",
    "employmentType",
    "workMode",
    "bloodGroup",
    "assignedHrId",
    "location",
    "joiningDate",
    "salary",
    "grade",
    "status",
    "user",
  ]);
function Ei(e) {
  const t = {};
  for (const [a, r] of Object.entries(e)) {
    if (r === void 0) continue;
    const n = Pi[a] || a;
    wi.has(n) && (t[n] = a === "status" && r === "Resigned" ? "Exited" : r);
  }
  return t;
}
const Si = new Set(["phone", "address", "location", "emergency", "bloodGroup"]);
function Ri(e) {
  return {
    employeeId: e.id,
    fullName: e.name,
    email: e.email || void 0,
    phone: e.phone || void 0,
    gender: e.gender || void 0,
    department: e.dept || void 0,
    departmentId: e.departmentId || void 0,
    designation: e.designation || void 0,
    designationId: e.designationId || void 0,
    manager: e.manager || void 0,
    employmentType: e.employmentType || void 0,
    location: e.location || void 0,
    joiningDate: e.joining || void 0,
    salary: e.salary || void 0,
    grade: e.grade || void 0,
    status: e.status === "Probation" ? "Probation" : "Active",
  };
}
function sr(e) {
  const t =
    e.status === "Closed"
      ? "Closed"
      : e.status === "On Hold"
        ? "On Hold"
        : "Open";
  return {
    jobId: String(e.id || `JOB-${Date.now()}`),
    title: e.title || void 0,
    department: e.dept || void 0,
    location: e.location || void 0,
    openings: Number(e.vacancies || 1),
    description: e.description || void 0,
    status: t,
  };
}
function Di(e) {
  return ["Planning", "Active", "On Hold", "Completed"].includes(String(e))
    ? String(e)
    : "Planning";
}
function nr(e) {
  return {
    name: e.name || void 0,
    description: e.description || void 0,
    status: e.status === void 0 ? void 0 : Di(e.status),
    manager: Ye(e.manager) || void 0,
    members: Qn(e.members),
    startDate: e.start || void 0,
    endDate: e.end || void 0,
    progress: e.progress === void 0 ? void 0 : Number(e.progress),
  };
}
function rt(e) {
  return {
    title: e.title || void 0,
    assignee: Ye(e.assignee) || void 0,
    status: Za(String(e.status || "To Do")),
    due: e.due || void 0,
  };
}
function st(e) {
  return {
    name: e.name || void 0,
    email: e.email || void 0,
    stage: Tn(String(e.stage || "Applied")),
    source: e.source || void 0,
  };
}
function Mi(e) {
  const [t, a] = e.split(":"),
    r = Ee.find((i) => String(i._id) === t),
    n = Number(a);
  if (!r || Number.isNaN(n))
    throw new Error("Candidate not found on the server.");
  return { hiring: r, index: n };
}
function Ui(e) {
  const t = ["IT", "HR", "Payroll", "Facilities", "Other"],
    a = String(e || "");
  if (t.includes(a)) return a;
  const r = a.toLowerCase();
  for (const n of t) if (r.includes(n.toLowerCase())) return n;
  return "Other";
}
async function Ti(e) {
  switch (e.type) {
    case "add":
      return _i(e.collection, e.item);
    case "update":
      return Ai(e.collection, e.id, e.patch);
    case "remove":
      return ji(e.collection, e.id);
    case "override":
      return Hi(e.key, e.record);
    case "set":
      return Ii(e.patch);
    case "reset":
      return;
  }
}
async function _i(e, t) {
  switch (e) {
    case "employees": {
      const a = Ri(t);
      if (!a.employeeId || !a.fullName)
        throw new Error("employeeId and full name are required.");
      await x("POST", "/api/employees", a);
      return;
    }
    case "departments": {
      await x("POST", "/api/departments", {
        name: t.name,
        description: t.description || void 0,
        isActive: t.active !== !1,
      });
      return;
    }
    case "designations": {
      await x("POST", "/api/designations", {
        name: t.title,
        departmentId: t.deptId,
        description: t.description || void 0,
        isActive: t.active !== !1,
      });
      return;
    }
    case "leaveRequests": {
      await x("POST", "/api/leaves", {
        type: Nn(String(t.type || "Casual Leave")),
        from: t.from,
        to: t.to,
        days: Number(t.days || 1),
        halfDay: !!t.halfDay,
        reason: t.reason || void 0,
        approvalAuthority: t.approvalAuthority || "Manager",
      });
      return;
    }
    case "announcements": {
      await x("POST", "/api/notices", {
        title: t.title,
        body: t.body,
        pinned: !!t.pinned,
        audience: "all",
        status: "Published",
      });
      return;
    }
    case "tickets": {
      await x("POST", "/api/helpdesk", {
        subject: t.subject,
        description: t.message,
        category: Ui(t.category),
        priority: "Medium",
      });
      return;
    }
    case "jobs": {
      await x("POST", "/api/hiring", sr(t));
      return;
    }
    case "candidates": {
      const a = Ee.find((n) => String(n._id) === String(t.jobId));
      if (!a) throw new Error("Job opening not found on the server.");
      const r = [...(a.candidates || []).map((n) => st(n)), st(t)];
      await x("PUT", `/api/hiring/${a._id}`, { candidates: r });
      return;
    }
    case "projects": {
      await x("POST", "/api/projects", nr(t));
      return;
    }
    case "tasks": {
      const a = be.find((n) => String(n._id) === String(t.projectId));
      if (!a) throw new Error("Project not found on the server.");
      const r = [...(a.tasks || []).map((n) => rt(n)), rt(t)];
      await x("PUT", `/api/projects/${a._id}`, { tasks: r });
      return;
    }
    case "reviews": {
      await x("POST", "/api/performance", {
        employee: ye(t.employeeId),
        cycle: t.cycle || t.period || String(new Date().getFullYear()),
        rating: Wa(t.rating, t.score),
        managerFeedback: t.comments || void 0,
        status: "Finalized",
      });
      return;
    }
    case "promotions": {
      await x("POST", "/api/transfers", {
        employee: ye(t.employeeId),
        type: "Promotion",
        fromDesignation: t.from || void 0,
        toDesignation: t.to || void 0,
        effectiveDate: t.effective || void 0,
        reason: t.reason || void 0,
        status: "Pending",
      });
      return;
    }
    case "transfers": {
      await x("POST", "/api/transfers", {
        employee: ye(t.employeeId),
        type: "Transfer",
        toDepartment: t.toDept || void 0,
        toLocation: t.toLoc || void 0,
        effectiveDate: t.effective || void 0,
        reason: t.reason || void 0,
        status: "Pending",
      });
      return;
    }
    case "exits": {
      await x("POST", "/api/offboarding", {
        employee: ye(t.employeeId),
        reason: [
          "Resignation",
          "Termination",
          "End of Contract",
          "Retirement",
          "Other",
        ].includes(String(t.reason))
          ? t.reason
          : "Resignation",
        lastWorkingDate: t.lastDay || void 0,
        notes: t.noticePeriod ? `Notice period: ${t.noticePeriod}` : void 0,
      });
      return;
    }
    case "teamTasks": {
      await x("POST", "/api/team-tasks", {
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        startDate: t.startDate,
        dueDate: t.dueDate,
        assignedTo: t.assignedTo.map((a) => ye(a)),
        team: t.team,
        project: t.project,
        tags: t.tags,
        estimatedHours: t.estimatedHours,
      });
      return;
    }
    default:
      throw Ot.has(e)
        ? new Error("This recruitment step is not stored by the server yet.")
        : new Error("This action is not available for server sessions yet.");
  }
}
async function Ai(e, t, a) {
  switch (e) {
    case "employees": {
      const r = Object.keys(a),
        n = (L == null ? void 0 : L.employeeId) && t === L.employeeId,
        i = r.length > 0 && r.every((l) => Si.has(l));
      if (n && i) {
        await x("PUT", "/api/employees/me/profile", {
          phone: a.phone,
          address: a.address,
          location: a.location,
          emergencyContact: a.emergency,
        });
        return;
      }
      await x("PUT", `/api/employees/${t}`, Ei(a));
      return;
    }
    case "departments": {
      const r = {};
      (a.name !== void 0 && (r.name = a.name),
        a.description !== void 0 && (r.description = a.description),
        a.active !== void 0 && (r.isActive = a.active),
        await x("PATCH", `/api/departments/${encodeURIComponent(t)}`, r));
      return;
    }
    case "designations": {
      const r = {};
      (a.title !== void 0 && (r.name = a.title),
        a.deptId !== void 0 && (r.departmentId = a.deptId),
        a.description !== void 0 && (r.description = a.description),
        a.active !== void 0 && (r.isActive = a.active),
        await x("PATCH", `/api/designations/${encodeURIComponent(t)}`, r));
      return;
    }
    case "leaveRequests": {
      await x("PUT", `/api/leaves/${t}`, {
        status: a.status,
        managerNote: a.managerNote,
      });
      return;
    }
    case "announcements": {
      await x("PUT", `/api/notices/${t}`, {
        title: a.title,
        body: a.body,
        pinned: a.pinned,
      });
      return;
    }
    case "tickets": {
      await x("PUT", `/api/helpdesk/${t}`, { status: a.status });
      return;
    }
    case "jobs": {
      await x("PUT", `/api/hiring/${t}`, sr({ ...a, id: t }));
      return;
    }
    case "candidates": {
      const { hiring: r, index: n } = Mi(t),
        i = { ...((r.candidates || [])[n] || {}), ...a },
        l = (r.candidates || []).map((u, d) => st(d === n ? i : u));
      await x("PUT", `/api/hiring/${r._id}`, { candidates: l });
      return;
    }
    case "projects": {
      await x("PUT", `/api/projects/${t}`, nr(a));
      return;
    }
    case "tasks": {
      const r = be.find((i) =>
        (i.tasks || []).some((l, u) => String(l._id || `${i._id}:${u}`) === t),
      );
      if (!r) throw new Error("Task not found on the server.");
      if (Object.keys(a).length === 1 && a.status !== void 0) {
        await x(
          "PUT",
          `/api/projects/${r._id}/tasks/${t.split(":").length > 1 ? t.split(":")[1] : t}`,
          { status: Za(String(a.status)) },
        );
        return;
      }
      const n = (r.tasks || []).map((i, l) => {
        const u = String(i._id || `${r._id}:${l}`);
        return rt(u === t ? { ...i, ...a } : i);
      });
      await x("PUT", `/api/projects/${r._id}`, { tasks: n });
      return;
    }
    case "targets": {
      const [r, n] = t.split(":"),
        i = je.find((d) => String(d._id) === r),
        l = Number(n);
      if (!i || Number.isNaN(l))
        throw new Error("Performance record not found on the server.");
      const u = (i.goals || []).map((d, m) =>
        m !== l
          ? {
              title: d.title,
              weightage: d.weightage,
              target: d.target,
              achieved: d.achieved,
              status: d.status,
            }
          : {
              title: d.title,
              weightage: d.weightage,
              target: d.target,
              achieved: a.achieved !== void 0 ? String(a.achieved) : d.achieved,
              status: a.status !== void 0 ? String(a.status) : d.status,
            },
      );
      await x("PUT", `/api/performance/${r}`, { goals: u });
      return;
    }
    case "reviews": {
      await x("PUT", `/api/performance/${t}`, {
        rating: Wa(a.rating, a.score),
        managerFeedback: a.comments,
        cycle: a.cycle || a.period,
      });
      return;
    }
    case "exits": {
      const r = {};
      (a.status !== void 0 && (r.status = On(String(a.status)) || "Completed"),
        a.clearance === "Completed" &&
          (r.clearance = Ht.map((n) => ({ item: n, done: !0 }))),
        await x("PUT", `/api/offboarding/${t}`, r));
      return;
    }
    case "teamTasks": {
      const r = {};
      (a.title !== void 0 && (r.title = a.title),
        a.description !== void 0 && (r.description = a.description),
        a.status !== void 0 && (r.status = a.status),
        a.priority !== void 0 && (r.priority = a.priority),
        a.startDate !== void 0 && (r.startDate = a.startDate),
        a.dueDate !== void 0 && (r.dueDate = a.dueDate),
        a.assignedTo !== void 0 &&
          (r.assignedTo = a.assignedTo.map((n) => ye(n))),
        a.team !== void 0 && (r.team = a.team),
        a.project !== void 0 && (r.project = a.project),
        a.tags !== void 0 && (r.tags = a.tags),
        a.estimatedHours !== void 0 && (r.estimatedHours = a.estimatedHours),
        a.actualHours !== void 0 && (r.actualHours = a.actualHours),
        await x("PUT", `/api/team-tasks/${t}`, r));
      return;
    }
    default:
      if (Ot.has(e)) return;
      throw new Error("This edit is not available for server sessions yet.");
  }
}
async function ji(e, t) {
  switch (e) {
    case "employees":
      await x("DELETE", `/api/employees/${t}`);
      return;
    case "departments":
      await x("DELETE", `/api/departments/${encodeURIComponent(t)}`);
      return;
    case "designations":
      await x("DELETE", `/api/designations/${encodeURIComponent(t)}`);
      return;
    case "leaveRequests":
      await x("DELETE", `/api/leaves/${t}`);
      return;
    case "announcements":
      await x("DELETE", `/api/notices/${t}`);
      return;
    case "documents":
      await x("DELETE", `/api/documents/${t}`);
      return;
    case "promotions":
    case "transfers":
      await x("PUT", `/api/transfers/${t}`, { status: "Implemented" });
      return;
    case "tasks": {
      const a = be.find((n) =>
        (n.tasks || []).some((i, l) => String(i._id || `${n._id}:${l}`) === t),
      );
      if (!a) throw new Error("Task not found on the server.");
      const r = (a.tasks || [])
        .filter((n, i) => String(n._id || `${a._id}:${i}`) !== t)
        .map((n) => rt(n));
      await x("PUT", `/api/projects/${a._id}`, { tasks: r });
      return;
    }
    case "teamTasks": {
      await x("DELETE", `/api/team-tasks/${t}`);
      return;
    }
    default:
      throw new Error("This removal is not available for server sessions yet.");
  }
}
async function Hi(e, t) {
  const [a] = e.split("|");
  if (!a || !(L != null && L.employeeId) || a !== L.employeeId)
    throw new Error(
      "Only your own attendance can be recorded from this portal.",
    );
  t.checkOut
    ? await x("POST", "/api/attendance/check-out")
    : await x("POST", "/api/attendance/check-in", {
        status: t.status === "wfh" ? "wfh" : "present",
      });
}
async function Ii(e) {
  if (e.notifications !== void 0) {
    await x("PUT", "/api/notifications/read-all");
    return;
  }
  if (e.exitChecklists !== void 0) {
    const t = Q == null ? void 0 : Q.getData(),
      a = e.exitChecklists,
      r = Object.keys(a);
    for (const n of r) {
      const i = (t == null ? void 0 : t.exitChecklists[n]) || [],
        l = a[n] || [];
      (i.length === l.length && i.every((u, d) => u === l[d])) ||
        (await x("PUT", `/api/offboarding/${n}`, {
          clearance: Ht.map((u) => ({ item: u, done: l.includes(u) })),
        }));
    }
    return;
  }
  e.audit;
}
function Vi(e) {
  switch (e.type) {
    case "add":
    case "update":
    case "remove": {
      const t = tr[e.collection];
      return t ? [...t] : [];
    }
    case "override":
      return ["attendance"];
    case "set":
      return e.patch.notifications !== void 0
        ? ["notifications"]
        : e.patch.exitChecklists !== void 0
          ? ["offboarding"]
          : [];
    default:
      return [];
  }
}
async function Oi(e) {
  await Ti(e);
}
function Li(e, t) {
  const a = ki(e);
  if (a) {
    We(a, "error");
    return;
  }
  const r = rr(e);
  if ((t(e), r)) {
    We(r, "info");
    return;
  }
  Kr();
  const n = Vi(e);
  Oi(e)
    .then(async () => {
      if (n.length)
        try {
          await me(n);
        } catch {}
      ma(!0);
    })
    .catch(async (i) => {
      We(At(i), "error");
      try {
        await me(n);
      } catch {}
      ma(!1);
    });
}
function $i(e) {
  typeof requestIdleCallback == "function"
    ? requestIdleCallback(e, { timeout: 500 })
    : window.setTimeout(e, 0);
}
function kt() {
  return {
    version: 1,
    employees: [],
    departments: [],
    designations: [],
    jobs: [],
    candidates: [],
    interviews: [],
    offers: [],
    onboarding: [],
    onboardingItems: [],
    projects: [],
    tasks: [],
    teamTasks: [],
    targets: [],
    reviews: [],
    training: [],
    promotions: [],
    transfers: [],
    exits: [],
    exitItems: [],
    exitChecklists: {},
    documents: [],
    announcements: [],
    tickets: [],
    todos: [],
    leaveRequests: [],
    leaveBalance: { total: 0, used: 0, casual: 0, sick: 0, paidEarned: 0 },
    attendanceOverrides: {},
    locationLog: [],
    holidays: [],
    payrollRuns: [],
    notifications: [],
    audit: [],
    events: [],
    funnel: [],
    currentUserId: "",
    seq: 0,
  };
}
const ir = c.createContext(null);
function Yi({ children: e }) {
  const [t, a] = c.useReducer(Qs, void 0, () => Ws() ?? kt()),
    [r, n] = c.useState(!1),
    [i, l] = c.useState(!0),
    u = c.useRef(t);
  u.current = t;
  const d = c.useRef(t.seq);
  ((d.current = Math.max(d.current, t.seq)),
    c.useEffect(() => {
      Zs(t);
    }, [t]),
    Zn({ dispatch: a, getData: () => u.current }));
  const m = c.useCallback((C) => {
      if (qe() && (xi(C) || rr(C))) {
        Li(C, a);
        return;
      }
      a(C);
    }, []),
    b = c.useCallback((C, D = 3) => {
      const { id: z, seq: te } = rn(C, d.current, D);
      return ((d.current = te), a({ type: "set", patch: { seq: te } }), z);
    }, []),
    y = c.useCallback((C, D = "", z = "HR Admin") => {
      qe() ||
        a({
          type: "set",
          patch: {
            audit: [
              {
                id: `AUD-${Date.now()}-${Math.round(Math.random() * 999)}`,
                action: C,
                user: z,
                date: Ne(),
                time: Ya(),
                record: D,
              },
              ...u.current.audit,
            ].slice(0, 120),
          },
        });
    }, []),
    N = c.useCallback((C) => {
      qe() ||
        a({
          type: "set",
          patch: {
            notifications: [
              { id: `NTF-${Date.now()}`, text: C, time: "just now", read: !1 },
              ...u.current.notifications,
            ].slice(0, 30),
          },
        });
    }, []),
    P = c.useCallback(() => {
      (ya(), (d.current = 0), a({ type: "reset", data: kt() }));
    }, []),
    T = c.useCallback(
      (C) => {
        const D = { id: b("GEO", 4), ...C };
        return qe()
          ? (C.kind === "login" && Pe.recordLocation(D).catch(() => {}), D)
          : (a({ type: "add", collection: "locationLog", item: D }),
            Pe.recordLocation(D).catch(() => {}),
            D);
      },
      [b],
    ),
    v = c.useCallback((C) => {
      (Pa(C),
        va(!0),
        n(!0),
        l(!1),
        a({ type: "set", patch: Xa(C.employeeId) }),
        $i(() => {
          vi()
            .then((D) => {
              (a({ type: "set", patch: D }), l(!0));
            })
            .catch((D) => {
              (l(!0),
                We(
                  D instanceof Error
                    ? D.message
                    : "Could not load your workspace from the server.",
                  "error",
                ));
            });
        }));
    }, []),
    E = c.useCallback(() => {
      (Pa(null),
        va(!1),
        n(!1),
        ya(),
        (d.current = 0),
        a({ type: "reset", data: kt() }));
    }, []),
    h = c.useMemo(
      () => t.employees.find((C) => C.id === t.currentUserId) ?? null,
      [t.employees, t.currentUserId],
    ),
    g = c.useMemo(
      () => ({
        data: t,
        dispatch: m,
        nextId: b,
        audit: y,
        notify: N,
        reset: P,
        logLocation: T,
        currentEmployee: h,
        apiMode: r,
        hydrated: i,
        enableApiSession: v,
        disableApiSession: E,
      }),
      [t, m, b, y, N, P, T, h, r, i, v, E],
    );
  return s.jsxDEV(
    ir.Provider,
    { value: g, children: e },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/store/AppContext.tsx",
      lineNumber: 283,
      columnNumber: 10,
    },
    this,
  );
}
function Lt() {
  const e = c.useContext(ir);
  if (!e) throw new Error("useApp must be used inside <AppProvider>");
  return e;
}
function wa(e) {
  typeof requestIdleCallback == "function"
    ? requestIdleCallback(e, { timeout: 500 })
    : window.setTimeout(e, 0);
}
function Bi(e) {
  return e.expiresAt > Date.now() + 6e4;
}
const or = c.createContext(null);
function Fi({ children: e }) {
  const {
      logLocation: t,
      apiMode: a,
      enableApiSession: r,
      disableApiSession: n,
    } = Lt(),
    [i, l] = c.useState(null),
    [u, d] = c.useState("booting"),
    [m, b] = c.useState(null),
    [y, N] = c.useState(!1),
    [P, T] = c.useState(!1),
    [v, E] = c.useState(!1),
    h = c.useCallback(async (S) => {
      try {
        const _ = await Pe.sessionActivity(S);
        b({ ..._, skewMs: _.serverNow - Date.now() });
      } catch {}
    }, []),
    g = c.useCallback(async () => {
      try {
        const S = await $a();
        (N(!!S.checkedInToday), T(!!S.hasOpenSession));
      } catch {}
    }, []),
    C = c.useCallback(async () => {
      i && (await g());
    }, [i, g]);
  c.useEffect(() => {
    let S = !1;
    const _ = se();
    if (!_) {
      d("guest");
      return;
    }
    if (
      (l(_.user),
      E(!!_.user.mustChangePassword),
      d("authenticated"),
      _.source === "api" &&
        r({
          role: _.user.role,
          employeeId: _.user.employeeId ?? null,
          name: _.user.name,
          email: _.user.email,
        }),
      _.source === "api")
    ) {
      const Z = (k) => {
        (ps(k)
          .then(($) => {
            S || (l($.user), E(!!$.user.mustChangePassword), Oa());
          })
          .catch(() => {}),
          wa(() => void h(k)),
          wa(() => void g()));
      };
      if (Bi(_)) {
        Z(_.accessToken);
        return;
      }
      if (_.accessToken) {
        Pe.me(_.accessToken)
          .then((k) => {
            S ||
              (l(k),
              E(!!k.mustChangePassword),
              d("authenticated"),
              r({
                role: k.role,
                employeeId: k.employeeId ?? null,
                name: k.name,
                email: k.email,
              }),
              Z(_.accessToken));
          })
          .catch(() => {
            S || (ge(), d("guest"));
          });
        return;
      }
      tt().then((k) => {
        if (S || !k) {
          k || (ge(), d("guest"));
          return;
        }
        (l(k.user), E(!!k.user.mustChangePassword), Z(k.accessToken));
      });
      return;
    }
    return () => {
      S = !0;
    };
  }, [h, r, g]);
  const D = c.useCallback(
      async (S, _, Z) => {
        const k = Ba(),
          $ = await Pe.login(S, _, Z);
        (l($.user),
          d("authenticated"),
          E(!!$.user.mustChangePassword),
          $.source === "api"
            ? r({
                role: $.user.role,
                employeeId: $.user.employeeId ?? null,
                name: $.user.name,
                email: $.user.email,
              })
            : a && n(),
          h($.accessToken),
          C(),
          k.then(({ point: X }) => {
            X &&
              t({
                kind: "login",
                ref: $.sessionId,
                employeeId: $.user.employeeId ?? null,
                email: $.user.email,
                ...X,
              });
          }));
      },
      [t, h, r, n, a, C],
    ),
    z = c.useCallback(async () => {
      const S = se();
      let _ = null;
      if (S)
        try {
          _ = await Pe.logout(S.accessToken);
        } catch {
          ge();
        }
      return (
        l(null),
        b(null),
        N(!1),
        T(!1),
        d("guest"),
        (S == null ? void 0 : S.source) === "api" && n(),
        _
      );
    }, [n]),
    te = c.useMemo(() => {
      const S = i == null ? void 0 : i.role;
      return {
        user: i,
        status: u,
        activity: m,
        login: D,
        logout: z,
        canVisitPage: (_) =>
          S
            ? i != null && i.nav && i.nav.length
              ? i.nav.includes(_)
              : es(S, _)
            : !1,
        canSeeSalary: S ? Ha(S) : !1,
        canManage: S ? ts(S) : !1,
        mustChangePassword: v,
        checkedInToday: y,
        hasOpenSession: P,
        fetchAttendanceState: C,
      };
    }, [i, u, m, D, z, v, y, P, C]);
  return s.jsxDEV(
    or.Provider,
    { value: te, children: e },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/context/AuthContext.tsx",
      lineNumber: 287,
      columnNumber: 10,
    },
    this,
  );
}
function ne() {
  const e = c.useContext(or);
  if (!e) throw new Error("useAuth must be used inside <AuthProvider>");
  return e;
}
const lr = "cyethackHRM.theme",
  cr = c.createContext(null);
function Gi() {
  try {
    const e = window.localStorage.getItem(lr);
    if (e === "light" || e === "dark") return e;
  } catch {}
  return "dark";
}
function Ji({ children: e }) {
  const [t, a] = c.useState(Gi);
  c.useEffect(() => {
    document.body.classList.toggle("theme-light", t === "light");
    try {
      window.localStorage.setItem(lr, t);
    } catch {}
  }, [t]);
  const r = c.useMemo(
    () => ({
      theme: t,
      setTheme: a,
      toggleTheme: () => a((n) => (n === "dark" ? "light" : "dark")),
    }),
    [t],
  );
  return s.jsxDEV(
    cr.Provider,
    { value: r, children: e },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/context/ThemeContext.tsx",
      lineNumber: 46,
      columnNumber: 10,
    },
    this,
  );
}
function Ki() {
  const e = c.useContext(cr);
  if (!e) throw new Error("useTheme must be used inside <ThemeProvider>");
  return e;
}
const qi = "modulepreload",
  zi = function (e) {
    return "/" + e;
  },
  Ea = {},
  V = function (t, a, r) {
    let n = Promise.resolve();
    if (a && a.length > 0) {
      document.getElementsByTagName("link");
      const l = document.querySelector("meta[property=csp-nonce]"),
        u =
          (l == null ? void 0 : l.nonce) ||
          (l == null ? void 0 : l.getAttribute("nonce"));
      n = Promise.allSettled(
        a.map((d) => {
          if (((d = zi(d)), d in Ea)) return;
          Ea[d] = !0;
          const m = d.endsWith(".css"),
            b = m ? '[rel="stylesheet"]' : "";
          if (document.querySelector(`link[href="${d}"]${b}`)) return;
          const y = document.createElement("link");
          if (
            ((y.rel = m ? "stylesheet" : qi),
            m || (y.as = "script"),
            (y.crossOrigin = ""),
            (y.href = d),
            u && y.setAttribute("nonce", u),
            document.head.appendChild(y),
            m)
          )
            return new Promise((N, P) => {
              (y.addEventListener("load", N),
                y.addEventListener("error", () =>
                  P(new Error(`Unable to preload CSS for ${d}`)),
                ));
            });
        }),
      );
    }
    function i(l) {
      const u = new Event("vite:preloadError", { cancelable: !0 });
      if (((u.payload = l), window.dispatchEvent(u), !u.defaultPrevented))
        throw l;
    }
    return n.then((l) => {
      for (const u of l || []) u.status === "rejected" && i(u.reason);
      return t().catch(i);
    });
  },
  Sa = {
    dashboard:
      '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    userCheck:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    userPlus:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
    userMinus:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    calendar:
      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    clipboardCheck:
      '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    clipboardList:
      '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    banknote:
      '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>',
    briefcase:
      '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    trendingUp: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    fileText:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    barChart:
      '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    chartPie:
      '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    folderKanban:
      '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v6"/><path d="M16 10v2"/>',
    settings:
      '<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
    logout:
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    chevrons: '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle:
      '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    alertTriangle:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    printer:
      '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    phone:
      '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mapPin:
      '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    building:
      '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/><path d="M12 14h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
    trash:
      '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54Z"/>',
    megaphone:
      '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    lifeBuoy:
      '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/><circle cx="12" cy="12" r="4"/>',
    sitemap:
      '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="9" y="15" width="6" height="6" rx="1"/><path d="M6 9v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9"/><path d="M12 15v-3"/>',
    award:
      '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    graduationCap:
      '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    arrowRightLeft:
      '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sparkles:
      '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    helpCircle:
      '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    refresh:
      '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    wallet:
      '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  };
function I({ name: e, size: t = 18, className: a, style: r }) {
  const n = Sa[e] ?? Sa.dashboard;
  return s.jsxDEV(
    "svg",
    {
      width: t,
      height: t,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.75,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className: a,
      style: r,
      dangerouslySetInnerHTML: { __html: n },
    },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Icon.tsx",
      lineNumber: 99,
      columnNumber: 5,
    },
    this,
  );
}
function Jl({ status: e }) {
  return s.jsxDEV(
    "span",
    { className: `pill-status ${an(e)}`, children: e },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 12,
      columnNumber: 10,
    },
    this,
  );
}
function $t({ name: e, size: t = 32, seed: a }) {
  return s.jsxDEV(
    "span",
    {
      className: `avatar avatar-${t}`,
      style: { background: en(a || e) },
      "aria-hidden": "true",
      children: Xs(e),
    },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 18,
      columnNumber: 5,
    },
    this,
  );
}
function Kl({ name: e, sub: t, seed: a, size: r = 32 }) {
  return s.jsxDEV(
    "span",
    {
      className: "emp-cell",
      children: [
        s.jsxDEV(
          $t,
          { name: e, seed: a || e, size: r },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 42,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          {
            className: "who",
            children: [
              s.jsxDEV(
                "b",
                { children: e },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                  lineNumber: 44,
                  columnNumber: 9,
                },
                this,
              ),
              t
                ? s.jsxDEV(
                    "span",
                    { children: t },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 45,
                      columnNumber: 16,
                    },
                    this,
                  )
                : null,
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 43,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 41,
      columnNumber: 5,
    },
    this,
  );
}
function ql({ value: e, label: t }) {
  const a = Math.max(0, Math.min(100, Math.round(e || 0)));
  return s.jsxDEV(
    "div",
    {
      children: [
        t
          ? s.jsxDEV(
              "div",
              {
                className: "progress-label",
                children: [
                  s.jsxDEV(
                    "span",
                    { children: t },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 58,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "span",
                    { className: "pct", children: [a, "%"] },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 59,
                      columnNumber: 11,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 57,
                columnNumber: 9,
              },
              this,
            )
          : null,
        s.jsxDEV(
          "div",
          {
            className: "progress",
            role: "progressbar",
            "aria-valuenow": a,
            "aria-valuemin": 0,
            "aria-valuemax": 100,
            "aria-label": t ?? `Progress ${a}%`,
            children: s.jsxDEV(
              "i",
              { style: { width: `${a}%` } },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 70,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 62,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 55,
      columnNumber: 5,
    },
    this,
  );
}
function zl({ value: e, label: t }) {
  const a = Math.max(0, Math.min(100, Math.round(e || 0)));
  return s.jsxDEV(
    "span",
    {
      className: "inline-bar-wrap",
      children: [
        s.jsxDEV(
          "span",
          {
            className: "inline-bar",
            role: "progressbar",
            "aria-valuenow": a,
            "aria-valuemin": 0,
            "aria-valuemax": 100,
            "aria-label": t ?? `Progress ${a}%`,
            children: s.jsxDEV(
              "i",
              { style: { width: `${a}%` } },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 89,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 81,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          { className: "pct", children: [a, "%"] },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 91,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 80,
      columnNumber: 5,
    },
    this,
  );
}
function Wi({ k: e, v: t, s: a }) {
  return s.jsxDEV(
    "div",
    {
      className: "stat-chip",
      children: [
        s.jsxDEV(
          "span",
          { className: "k", children: e },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 106,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          { className: "v", children: t },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 107,
            columnNumber: 7,
          },
          this,
        ),
        a
          ? s.jsxDEV(
              "span",
              { className: "s", children: a },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 108,
                columnNumber: 12,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 105,
      columnNumber: 5,
    },
    this,
  );
}
function Wl({ items: e }) {
  return e.length
    ? s.jsxDEV(
        "div",
        {
          className: "stat-row",
          children: e.map((t) =>
            s.jsxDEV(
              Wi,
              { ...t },
              t.k,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 118,
                columnNumber: 9,
              },
              this,
            ),
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
          lineNumber: 116,
          columnNumber: 5,
        },
        this,
      )
    : null;
}
function Zl({ rows: e }) {
  return s.jsxDEV(
    "dl",
    {
      className: "detail-grid",
      children: e.map((t, a) =>
        typeof t == "string"
          ? s.jsxDEV(
              "dt",
              { className: "section", children: t },
              `s-${a}`,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 136,
                columnNumber: 11,
              },
              this,
            )
          : s.jsxDEV(
              "div",
              {
                style: { display: "contents" },
                children: [
                  s.jsxDEV(
                    "dt",
                    { children: t[0] },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 141,
                      columnNumber: 13,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "dd",
                    { children: t[1] },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 142,
                      columnNumber: 13,
                    },
                    this,
                  ),
                ],
              },
              `${t[0]}-${a}`,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 140,
                columnNumber: 11,
              },
              this,
            ),
      ),
    },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 133,
      columnNumber: 5,
    },
    this,
  );
}
function Ql({ tabs: e, active: t, onChange: a }) {
  return e.length < 2
    ? null
    : s.jsxDEV(
        "div",
        {
          className: "tabs",
          role: "tablist",
          children: e.map((r) =>
            s.jsxDEV(
              "button",
              {
                role: "tab",
                "aria-selected": r.key === t,
                className: `tab${r.key === t ? " active" : ""}`,
                onClick: () => a(r.key),
                children: r.label,
              },
              r.key,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 169,
                columnNumber: 9,
              },
              this,
            ),
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
          lineNumber: 167,
          columnNumber: 5,
        },
        this,
      );
}
function ur({ icon: e = "clipboardCheck", title: t, sub: a, action: r }) {
  return s.jsxDEV(
    "div",
    {
      className: "empty-state",
      children: [
        s.jsxDEV(
          "span",
          {
            className: "ic",
            children: s.jsxDEV(
              I,
              { name: e, size: 22 },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 198,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 197,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          { className: "title", children: t },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 200,
            columnNumber: 7,
          },
          this,
        ),
        a
          ? s.jsxDEV(
              "span",
              { className: "sub", children: a },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 201,
                columnNumber: 14,
              },
              this,
            )
          : null,
        r
          ? s.jsxDEV(
              "span",
              { className: "cta", children: r },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 202,
                columnNumber: 17,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 196,
      columnNumber: 5,
    },
    this,
  );
}
function Xl({ title: e, sub: t, tools: a }) {
  return s.jsxDEV(
    "div",
    {
      className: "ana-head",
      children: [
        s.jsxDEV(
          "div",
          {
            children: [
              s.jsxDEV(
                "h2",
                { children: e },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                  lineNumber: 220,
                  columnNumber: 9,
                },
                this,
              ),
              t
                ? s.jsxDEV(
                    "div",
                    { className: "sub", children: t },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                      lineNumber: 221,
                      columnNumber: 16,
                    },
                    this,
                  )
                : null,
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 219,
            columnNumber: 7,
          },
          this,
        ),
        a
          ? s.jsxDEV(
              "div",
              { className: "tools", children: a },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 223,
                columnNumber: 16,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 218,
      columnNumber: 5,
    },
    this,
  );
}
function ec({ value: e, label: t = "Copy", size: a = 16 }) {
  const [r, n] = c.useState(!1),
    i = async () => {
      try {
        (await navigator.clipboard.writeText(e),
          n(!0),
          window.setTimeout(() => n(!1), 1500));
      } catch {}
    };
  return s.jsxDEV(
    "button",
    {
      className: "copy-btn",
      onClick: i,
      type: "button",
      title: t,
      "aria-label": r ? "Copied" : t,
      children: [
        s.jsxDEV(
          I,
          { name: r ? "check" : "copy", size: a },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
            lineNumber: 265,
            columnNumber: 7,
          },
          this,
        ),
        r
          ? s.jsxDEV(
              "span",
              { className: "copy-hint", children: "Copied" },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
                lineNumber: 266,
                columnNumber: 17,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/primitives.tsx",
      lineNumber: 258,
      columnNumber: 5,
    },
    this,
  );
}
const ot =
  "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='15%2010.7%2030.4%2045.1'%20width='160'%20height='237'%20role='img'%20aria-label='Cyethack'%3e%3ctitle%3eCyethack%3c/title%3e%3cdefs%3e%3clinearGradient%20id='cx-bar'%20x1='0'%20y1='0'%20x2='0.3'%20y2='1'%3e%3cstop%20offset='0'%20stop-color='%235CA18C'/%3e%3cstop%20offset='0.35'%20stop-color='%234F8A7F'/%3e%3cstop%20offset='0.62'%20stop-color='%23437071'/%3e%3cstop%20offset='0.82'%20stop-color='%233C5B65'/%3e%3cstop%20offset='1'%20stop-color='%23304052'/%3e%3c/linearGradient%3e%3clinearGradient%20id='cx-arm'%20x1='0'%20y1='0'%20x2='0.15'%20y2='1'%3e%3cstop%20offset='0'%20stop-color='%2358A08D'/%3e%3cstop%20offset='0.7'%20stop-color='%23549B8A'/%3e%3cstop%20offset='1'%20stop-color='%234B897B'/%3e%3c/linearGradient%3e%3clinearGradient%20id='cx-flow'%20x1='0.35'%20y1='0'%20x2='0.55'%20y2='1'%3e%3cstop%20offset='0'%20stop-color='%2354A08C'/%3e%3cstop%20offset='0.42'%20stop-color='%23477B76'/%3e%3cstop%20offset='0.66'%20stop-color='%233A5B6A'/%3e%3cstop%20offset='1'%20stop-color='%232E3C52'/%3e%3c/linearGradient%3e%3clinearGradient%20id='cx-flow-inner'%20x1='0.3'%20y1='0'%20x2='0.5'%20y2='1'%3e%3cstop%20offset='0'%20stop-color='%23549B8A'/%3e%3cstop%20offset='0.4'%20stop-color='%23467272'/%3e%3cstop%20offset='0.75'%20stop-color='%23385660'/%3e%3cstop%20offset='1'%20stop-color='%2331415A'/%3e%3c/linearGradient%3e%3cfilter%20id='cx-shadow'%20x='-20%25'%20y='-20%25'%20width='140%25'%20height='140%25'%3e%3cfeDropShadow%20dx='0.5'%20dy='1.1'%20stdDeviation='0.55'%20flood-color='%230E2130'%20flood-opacity='0.3'/%3e%3c/filter%3e%3cfilter%20id='cx-shadow-soft'%20x='-30%25'%20y='-80%25'%20width='160%25'%20height='260%25'%3e%3cfeDropShadow%20dx='0.45'%20dy='0.95'%20stdDeviation='0.5'%20flood-color='%230E2130'%20flood-opacity='0.26'/%3e%3c/filter%3e%3c/defs%3e%3cg%20filter='url(%23cx-shadow)'%3e%3cpath%20d='M%2020.1%2012.9%20C%2019.4%2014.6%2018.5%2016.8%2017.9%2019.3%20C%2017.4%2021.5%2017.0%2023.8%2017.0%2026.2%20C%2017.0%2029.0%2017.4%2032.2%2018.3%2035.2%20C%2019.3%2038.5%2021.1%2041.3%2023.3%2043.7%20C%2025.8%2046.3%2029.4%2048.9%2033.6%2050.9%20C%2036.9%2052.4%2040.2%2053.5%2043.2%2053.8%20L%2043.2%2049.8%20C%2041.4%2049.2%2039.4%2048.3%2035.6%2046.1%20C%2032.4%2044.3%2030.2%2042.3%2028.4%2040.2%20C%2025.8%2037.2%2023.8%2034.6%2022.4%2032.0%20C%2021.2%2029.7%2020.3%2027.5%2019.8%2025.4%20C%2019.6%2021.6%2019.8%2017.5%2020.1%2012.9%20Z'%20fill='url(%23cx-flow)'/%3e%3cpath%20d='M%2021.85%2020.6%20C%2021.85%2023.2%2022.05%2025.2%2022.4%2026.6%20C%2022.62%2028.0%2023.16%2030.4%2024.6%2032.6%20C%2026.3%2035.4%2028.6%2038.0%2031.2%2040.3%20C%2034.9%2043.3%2039.1%2045.7%2043.2%2046.9%20L%2043.2%2041.0%20C%2040.0%2040.0%2037.2%2038.6%2034.6%2036.4%20C%2031.9%2034.1%2030.0%2030.6%2029.4%2025.6%20C%2027.4%2025.6%2024.2%2025.6%2021.85%2025.6%20Z'%20fill='url(%23cx-flow-inner)'/%3e%3crect%20x='21.7'%20y='12.7'%20width='21.7'%20height='5.2'%20rx='0.6'%20fill='url(%23cx-bar)'%20filter='url(%23cx-shadow-soft)'/%3e%3crect%20x='21.7'%20y='20.4'%20width='21.5'%20height='5.3'%20rx='0.6'%20fill='url(%23cx-arm)'%20filter='url(%23cx-shadow-soft)'/%3e%3c/g%3e%3c/svg%3e";
function Zi({ rail: e, onToggleRail: t, onNavigate: a }) {
  const { user: r } = ne();
  if (!r) return null;
  const n = rs(r.role, r == null ? void 0 : r.nav);
  return s.jsxDEV(
    "aside",
    {
      className: "sidebar",
      "aria-label": "Modules",
      children: [
        s.jsxDEV(
          "div",
          {
            className: "logo",
            children: [
              s.jsxDEV(
                "img",
                { className: "logo-img", src: ot, alt: "" },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                  lineNumber: 28,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                "span",
                {
                  className: "logo-text",
                  children: [
                    s.jsxDEV(
                      "span",
                      { className: "logo-name", children: "CYETHACK" },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                        lineNumber: 30,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    s.jsxDEV(
                      "span",
                      { className: "logo-sub", children: "HRM Portal" },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                        lineNumber: 31,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                  lineNumber: 29,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
            lineNumber: 27,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "button",
          {
            className: "collapse-btn",
            onClick: t,
            "aria-label": e ? "Expand sidebar" : "Collapse sidebar",
            title: e ? "Expand sidebar" : "Collapse sidebar",
            type: "button",
            children: s.jsxDEV(
              I,
              { name: "chevrons", size: 13 },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                lineNumber: 42,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
            lineNumber: 35,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "nav",
          {
            className: "nav",
            children: n.map((i) =>
              s.jsxDEV(
                "div",
                {
                  children: [
                    s.jsxDEV(
                      "div",
                      { className: "nav-label", children: i.label },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                        lineNumber: 48,
                        columnNumber: 13,
                      },
                      this,
                    ),
                    i.items.map((l) =>
                      s.jsxDEV(
                        Br,
                        {
                          to: de[l.page] ?? "/",
                          end: de[l.page] === "/",
                          className: ({ isActive: u }) =>
                            `nav-item${u ? " active" : ""}`,
                          title: l.label ?? l.page,
                          onClick: a,
                          children: [
                            s.jsxDEV(
                              I,
                              { name: l.icon, size: 18 },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                                lineNumber: 58,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "span",
                              {
                                className: "nav-text",
                                children: l.label ?? l.page,
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                                lineNumber: 59,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        l.page,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                          lineNumber: 50,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    ),
                  ],
                },
                i.label,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                  lineNumber: 47,
                  columnNumber: 11,
                },
                this,
              ),
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
            lineNumber: 45,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "div",
          {
            className: "profile",
            children: [
              s.jsxDEV(
                $t,
                { name: r.name, seed: r.email, size: 36 },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                  lineNumber: 67,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                "span",
                {
                  className: "who",
                  children: [
                    s.jsxDEV(
                      "b",
                      { children: r.name },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                        lineNumber: 69,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    s.jsxDEV(
                      "span",
                      { children: r.designation ?? r.role },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                        lineNumber: 70,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
                  lineNumber: 68,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
            lineNumber: 66,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Sidebar.tsx",
      lineNumber: 26,
      columnNumber: 5,
    },
    this,
  );
}
function dr({
  title: e,
  onClose: t,
  children: a,
  footer: r,
  large: n,
  className: i,
}) {
  const l = c.useRef(null),
    u = c.useRef(null);
  return (
    c.useEffect(() => {
      u.current = document.activeElement;
      const d = l.current,
        m = () =>
          d
            ? Array.from(
                d.querySelectorAll("button,input,select,textarea,[tabindex]"),
              ).filter(
                (N) => N.offsetParent !== null || N === document.activeElement,
              )
            : [],
        b = m()[0];
      b ? b.focus() : d == null || d.focus();
      const y = (N) => {
        if (N.key === "Escape") {
          (N.stopPropagation(), t());
          return;
        }
        if (N.key !== "Tab" || !d) return;
        const P = m();
        if (!P.length) return;
        const T = P[0],
          v = P[P.length - 1];
        N.shiftKey && document.activeElement === T
          ? (N.preventDefault(), v.focus())
          : !N.shiftKey &&
            document.activeElement === v &&
            (N.preventDefault(), T.focus());
      };
      return (
        document.addEventListener("keydown", y, !0),
        () => {
          (document.removeEventListener("keydown", y, !0),
            u.current instanceof HTMLElement && u.current.focus());
        }
      );
    }, [t]),
    s.jsxDEV(
      "div",
      {
        className: i ? `scrim ${i}` : "scrim",
        onMouseDown: (d) => {
          d.target === d.currentTarget && t();
        },
        children: s.jsxDEV(
          "div",
          {
            ref: l,
            className: `modal${n ? " modal-lg" : ""}`,
            role: "dialog",
            "aria-modal": "true",
            "aria-label": e,
            tabIndex: -1,
            children: [
              s.jsxDEV(
                "div",
                {
                  className: "modal-head",
                  children: [
                    s.jsxDEV(
                      "h3",
                      { children: e },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                        lineNumber: 78,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    s.jsxDEV(
                      "button",
                      {
                        className: "icon-btn icon-btn-sm",
                        "aria-label": "Close",
                        onClick: t,
                        type: "button",
                        children: s.jsxDEV(
                          I,
                          { name: "x", size: 16 },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                            lineNumber: 80,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                        lineNumber: 79,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                  lineNumber: 77,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                "div",
                { className: "modal-body", children: a },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                  lineNumber: 83,
                  columnNumber: 9,
                },
                this,
              ),
              r
                ? s.jsxDEV(
                    "div",
                    { className: "modal-foot", children: r },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
                      lineNumber: 84,
                      columnNumber: 19,
                    },
                    this,
                  )
                : null,
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
            lineNumber: 69,
            columnNumber: 7,
          },
          this,
        ),
      },
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/ui/Modal.tsx",
        lineNumber: 63,
        columnNumber: 5,
      },
      this,
    )
  );
}
function Qi(e) {
  return e.startsWith("DEMO-");
}
function tc(e) {
  return e.filter((t) => !Qi(t.id));
}
function ac(e, t) {
  var a;
  return t
    ? (((a = e.find((r) => r.id === t)) == null ? void 0 : a.name) ?? t)
    : "—";
}
function rc(e, t) {
  var a;
  return t
    ? (((a = e.find((r) => r.id === t)) == null ? void 0 : a.name) ?? t)
    : "—";
}
function Xi(e, t) {
  const a = new Set([t]),
    r = (n) => {
      e.forEach((i) => {
        i.manager === n && !a.has(i.id) && (a.add(i.id), r(i.id));
      });
    };
  return (r(t), a);
}
function eo() {
  const { data: e } = Lt(),
    { canVisitPage: t, canManage: a, user: r } = ne(),
    n = nt(),
    [i, l] = c.useState(""),
    [u, d] = c.useState(!1),
    m = c.useRef(null),
    b = c.useRef(null),
    y = c.useMemo(
      () =>
        (r == null ? void 0 : r.portal) === "manager" && r.employeeId
          ? Xi(e.employees, r.employeeId)
          : null,
      [
        r == null ? void 0 : r.portal,
        r == null ? void 0 : r.employeeId,
        e.employees,
      ],
    );
  c.useEffect(() => {
    const v = (h) => {
        var C, D;
        const g = h.target;
        (g != null &&
          g.closest('input, textarea, select, [contenteditable="true"]')) ||
          ((h.ctrlKey || h.metaKey) &&
            h.key.toLowerCase() === "k" &&
            (h.preventDefault(), (C = m.current) == null || C.focus(), d(!0)),
          h.key === "Escape" && (d(!1), (D = m.current) == null || D.blur()));
      },
      E = (h) => {
        var g;
        ((g = b.current) != null && g.contains(h.target)) || d(!1);
      };
    return (
      document.addEventListener("keydown", v),
      document.addEventListener("mousedown", E),
      () => {
        (document.removeEventListener("keydown", v),
          document.removeEventListener("mousedown", E));
      }
    );
  }, []);
  const N = c.useMemo(() => {
      const v = i.trim().toLowerCase();
      if (v.length < 2) return [];
      const E = [];
      return (
        e.employees.forEach((h) => {
          if (y && !y.has(h.id)) return;
          `${h.name} ${h.id} ${h.designation} ${h.email}`
            .toLowerCase()
            .includes(v) &&
            E.push({
              group: "People",
              icon: "user",
              label: h.name,
              meta: h.id,
              page: "Employees",
            });
        }),
        e.leaveRequests.forEach((h) => {
          if (y && !y.has(h.employeeId)) return;
          const g = e.employees.find((D) => D.id === h.employeeId);
          `${h.id} ${(g == null ? void 0 : g.name) ?? ""} ${h.type} ${h.reason}`
            .toLowerCase()
            .includes(v) &&
            E.push({
              group: "Leave",
              icon: "calendar",
              label: `${(g == null ? void 0 : g.name) ?? h.employeeId} — ${h.type}`,
              meta: h.id,
              page: "Leave Approvals",
            });
        }),
        e.tickets
          .filter((h) => a || h.by === (r == null ? void 0 : r.employeeId))
          .forEach((h) => {
            `${h.subject} ${h.id} ${h.category}`.toLowerCase().includes(v) &&
              E.push({
                group: "Helpdesk",
                icon: "lifeBuoy",
                label: h.subject,
                meta: h.id,
                page: "Helpdesk",
              });
          }),
        e.documents
          .filter(
            (h) =>
              a ||
              h.owner === null ||
              h.owner === (r == null ? void 0 : r.employeeId),
          )
          .forEach((h) => {
            `${h.name} ${h.type}`.toLowerCase().includes(v) &&
              E.push({
                group: "Documents",
                icon: "fileText",
                label: h.name,
                meta: h.type,
                page: "Documents",
              });
          }),
        e.announcements.forEach((h) => {
          `${h.title} ${h.body}`.toLowerCase().includes(v) &&
            E.push({
              group: "Notice Board",
              icon: "megaphone",
              label: h.title,
              meta: $e(h.date),
              page: "Notice Board",
            });
        }),
        E.filter((h) => t(h.page)).slice(0, 12)
      );
    }, [i, e, t, y, a, r == null ? void 0 : r.employeeId]),
    P = c.useMemo(() => {
      const v = new Map();
      return (
        N.forEach((E) => {
          const h = v.get(E.group) ?? [];
          (h.push(E), v.set(E.group, h));
        }),
        Array.from(v.entries())
      );
    }, [N]),
    T = (v) => {
      (d(!1), l(""), n(de[v.page] ?? "/", { state: { query: v.label } }));
    };
  return s.jsxDEV(
    "div",
    {
      className: "search",
      ref: b,
      children: [
        s.jsxDEV(
          I,
          { name: "search", size: 16 },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
            lineNumber: 135,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "input",
          {
            ref: m,
            type: "search",
            placeholder: "Search people, leave, documents…",
            "aria-label": "Search the portal",
            value: i,
            onFocus: () => d(!0),
            onChange: (v) => {
              (l(v.target.value), d(!0));
            },
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
            lineNumber: 136,
            columnNumber: 7,
          },
          this,
        ),
        u && i.trim().length >= 2
          ? s.jsxDEV(
              "div",
              {
                className: "search-results",
                children:
                  P.length === 0
                    ? s.jsxDEV(
                        "div",
                        {
                          className: "search-group",
                          children: ["No matches for “", i.trim(), "”"],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                          lineNumber: 151,
                          columnNumber: 13,
                        },
                        this,
                      )
                    : P.map(([v, E]) =>
                        s.jsxDEV(
                          "div",
                          {
                            children: [
                              s.jsxDEV(
                                "div",
                                { className: "search-group", children: v },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                                  lineNumber: 155,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                              E.map((h, g) =>
                                s.jsxDEV(
                                  "button",
                                  {
                                    className: "search-hit",
                                    onClick: () => T(h),
                                    type: "button",
                                    children: [
                                      s.jsxDEV(
                                        I,
                                        { name: h.icon, size: 15 },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                                          lineNumber: 158,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                      h.label,
                                      s.jsxDEV(
                                        "span",
                                        { className: "meta", children: h.meta },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                                          lineNumber: 160,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  `${v}-${g}`,
                                  !0,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                                    lineNumber: 157,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                              ),
                            ],
                          },
                          v,
                          !0,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                            lineNumber: 154,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      ),
              },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
                lineNumber: 149,
                columnNumber: 9,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/GlobalSearch.tsx",
      lineNumber: 134,
      columnNumber: 5,
    },
    this,
  );
}
function ze(e) {
  const t = Math.floor(e / 3600),
    a = Math.floor((e % 3600) / 60);
  return t > 0 ? `${t}h ${a}m` : `${a}m`;
}
function to() {
  const { user: e } = ne(),
    [t, a] = c.useState(0),
    [r, n] = c.useState(0),
    [i, l] = c.useState(""),
    [u, d] = c.useState(!1);
  return (
    c.useEffect(() => {
      if (!e) return;
      let m = !0,
        b;
      const y = async () => {
        var N, P, T;
        try {
          const v = await $a();
          if (!m) return;
          (d(!!v.checkedInToday),
            a(((N = v.todayRow) == null ? void 0 : N.activeSeconds) ?? 0),
            n(((P = v.todayRow) == null ? void 0 : P.pausedSeconds) ?? 0),
            l(((T = v.todayRow) == null ? void 0 : T.status) ?? ""));
        } catch {}
      };
      return (
        y(),
        (b = setInterval(y, 3e4)),
        () => {
          ((m = !1), clearInterval(b));
        }
      );
    }, [e]),
    u
      ? s.jsxDEV(
          "span",
          {
            className: "chip",
            title: `Active: ${ze(t)} · Paused: ${ze(r)} · Status: ${i}`,
            children: [
              s.jsxDEV(
                I,
                { name: "clock", size: 12, style: { marginRight: 6 } },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/ActiveTimer.tsx",
                  lineNumber: 59,
                  columnNumber: 7,
                },
                this,
              ),
              "Active ",
              ze(t),
              r > 0 ? ` · paused ${ze(r)}` : "",
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/ActiveTimer.tsx",
            lineNumber: 58,
            columnNumber: 5,
          },
          this,
        )
      : s.jsxDEV(
          "span",
          {
            className: "chip",
            style: { background: "#f3f4f6", color: "var(--text-2)" },
            children: [
              s.jsxDEV(
                I,
                { name: "userCheck", size: 12, style: { marginRight: 6 } },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/ActiveTimer.tsx",
                  lineNumber: 52,
                  columnNumber: 9,
                },
                this,
              ),
              " Not checked in",
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/ActiveTimer.tsx",
            lineNumber: 51,
            columnNumber: 7,
          },
          this,
        )
  );
}
function ao({ page: e, onOpenDrawer: t }) {
  const { user: a, logout: r, canManage: n, activity: i } = ne(),
    { data: l, dispatch: u } = Lt(),
    { toast: d } = Oe(),
    { theme: m, toggleTheme: b } = Ki(),
    y = nt(),
    [N, P] = c.useState(null),
    [T, v] = c.useState(!1),
    [E, h] = c.useState(() => Date.now()),
    g = c.useRef(null);
  c.useEffect(() => {
    const k = (X) => {
        var U;
        ((U = g.current) != null && U.contains(X.target)) || P(null);
      },
      $ = (X) => {
        const U = X.target;
        (U != null &&
          U.closest('input, textarea, select, [contenteditable="true"]')) ||
          (X.key === "Escape" && P(null));
      };
    return (
      document.addEventListener("mousedown", k),
      document.addEventListener("keydown", $),
      () => {
        (document.removeEventListener("mousedown", k),
          document.removeEventListener("keydown", $));
      }
    );
  }, []);
  const C = (i == null ? void 0 : i.session.status) === "Active";
  c.useEffect(() => {
    if (!C) return;
    h(Date.now());
    const k = window.setInterval(() => h(Date.now()), 1e3);
    return () => window.clearInterval(k);
  }, [C]);
  const D = l.notifications.filter((k) => !k.read).length,
    z = i
      ? C
        ? Math.max(0, E + i.skewMs - i.session.loginAt)
        : (i.session.durationMs ?? 0)
      : 0,
    te = i
      ? [i.session, ...i.recent.filter((k) => k.id !== i.session.id)].slice(
          0,
          5,
        )
      : [],
    S = c.useMemo(
      () => `${bs[new Date().getDay()].slice(0, 3)}, ${$e(Ne())}`,
      [],
    ),
    _ = [
      { label: "Add Employee", icon: "userPlus", page: "Employees" },
      { label: "Mark Attendance", icon: "userCheck", page: "Attendance" },
      {
        label: "Approve Leaves",
        icon: "clipboardCheck",
        page: "Leave Approvals",
      },
      { label: "Run Payroll", icon: "banknote", page: "Payroll" },
      { label: "Post a Job", icon: "briefcase", page: "Recruitment" },
      { label: "Generate Report", icon: "barChart", page: "Reports" },
    ],
    Z = async () => {
      v(!1);
      const k = await r();
      (d(
        k != null && k.logoutAt
          ? `Signed out ${wt(k.logoutAt)} · ${Ae(k.logoutAt)} — session of ${at(k.durationMs ?? 0)} recorded.`
          : "You have been signed out.",
        "success",
      ),
        y("/login"));
    };
  return a
    ? s.jsxDEV(
        "header",
        {
          className: "topbar",
          ref: g,
          children: [
            s.jsxDEV(
              "button",
              {
                className: "icon-btn hamburger",
                onClick: t,
                "aria-label": "Open navigation",
                type: "button",
                children: s.jsxDEV(
                  I,
                  { name: "menu", size: 20 },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                    lineNumber: 110,
                    columnNumber: 9,
                  },
                  this,
                ),
              },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                lineNumber: 109,
                columnNumber: 7,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              {
                className: "page-head",
                children: [
                  s.jsxDEV(
                    "h1",
                    { children: e },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 114,
                      columnNumber: 9,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    { className: "date", children: S },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 115,
                      columnNumber: 9,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                lineNumber: 113,
                columnNumber: 7,
              },
              this,
            ),
            s.jsxDEV(
              "span",
              { className: "spacer" },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                lineNumber: 118,
                columnNumber: 7,
              },
              this,
            ),
            s.jsxDEV(
              eo,
              {},
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                lineNumber: 120,
                columnNumber: 7,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              {
                className: "topbar-controls",
                children: [
                  n
                    ? s.jsxDEV(
                        "div",
                        {
                          className: "menu-anchor",
                          children: [
                            s.jsxDEV(
                              "button",
                              {
                                className: "icon-btn",
                                "aria-label": "Quick actions",
                                "aria-expanded": N === "quick",
                                onClick: () =>
                                  P(N === "quick" ? null : "quick"),
                                type: "button",
                                children: s.jsxDEV(
                                  I,
                                  { name: "plus", size: 18 },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                    lineNumber: 132,
                                    columnNumber: 15,
                                  },
                                  this,
                                ),
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                lineNumber: 125,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            N === "quick"
                              ? s.jsxDEV(
                                  "div",
                                  {
                                    className: "menu",
                                    style: { width: 240 },
                                    children: _.map((k) =>
                                      s.jsxDEV(
                                        "button",
                                        {
                                          className: "menu-item",
                                          onClick: () => {
                                            (P(null), y(de[k.page] ?? "/"));
                                          },
                                          type: "button",
                                          children: [
                                            s.jsxDEV(
                                              I,
                                              { name: k.icon, size: 16 },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 146,
                                                columnNumber: 21,
                                              },
                                              this,
                                            ),
                                            k.label,
                                          ],
                                        },
                                        k.label,
                                        !0,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 137,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                    ),
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                    lineNumber: 135,
                                    columnNumber: 15,
                                  },
                                  this,
                                )
                              : null,
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                          lineNumber: 124,
                          columnNumber: 11,
                        },
                        this,
                      )
                    : null,
                  s.jsxDEV(
                    "button",
                    {
                      className: "icon-btn",
                      onClick: b,
                      "aria-label": "Toggle light / dark theme",
                      type: "button",
                      children: s.jsxDEV(
                        I,
                        { name: m === "dark" ? "sun" : "moon", size: 18 },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                          lineNumber: 156,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 155,
                      columnNumber: 9,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      className: "menu-anchor",
                      children: [
                        s.jsxDEV(
                          "button",
                          {
                            className: "icon-btn",
                            "aria-label": `Notifications (${D} unread)`,
                            "aria-expanded": N === "bell",
                            onClick: () => P(N === "bell" ? null : "bell"),
                            type: "button",
                            children: [
                              s.jsxDEV(
                                I,
                                { name: "bell", size: 18 },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                  lineNumber: 167,
                                  columnNumber: 13,
                                },
                                this,
                              ),
                              D > 0
                                ? s.jsxDEV(
                                    "span",
                                    { className: "badge-dot", children: D },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 168,
                                      columnNumber: 27,
                                    },
                                    this,
                                  )
                                : null,
                            ],
                          },
                          void 0,
                          !0,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                            lineNumber: 160,
                            columnNumber: 11,
                          },
                          this,
                        ),
                        N === "bell"
                          ? s.jsxDEV(
                              "div",
                              {
                                className: "menu",
                                style: { width: 320 },
                                children: [
                                  s.jsxDEV(
                                    "div",
                                    {
                                      className: "panel-head",
                                      children: "Notifications",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 172,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                  l.notifications
                                    .slice(0, 6)
                                    .map((k) =>
                                      s.jsxDEV(
                                        "div",
                                        {
                                          className: `notif${k.read ? " read" : ""}`,
                                          children: [
                                            s.jsxDEV(
                                              "span",
                                              { className: "dot" },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 175,
                                                columnNumber: 19,
                                              },
                                              this,
                                            ),
                                            s.jsxDEV(
                                              "span",
                                              {
                                                children: [
                                                  s.jsxDEV(
                                                    "p",
                                                    { children: k.text },
                                                    void 0,
                                                    !1,
                                                    {
                                                      fileName:
                                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                      lineNumber: 177,
                                                      columnNumber: 21,
                                                    },
                                                    this,
                                                  ),
                                                  s.jsxDEV(
                                                    "time",
                                                    { children: k.time },
                                                    void 0,
                                                    !1,
                                                    {
                                                      fileName:
                                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                      lineNumber: 178,
                                                      columnNumber: 21,
                                                    },
                                                    this,
                                                  ),
                                                ],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 176,
                                                columnNumber: 19,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        k.id,
                                        !0,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 174,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                    ),
                                  l.notifications.length === 0
                                    ? s.jsxDEV(
                                        "div",
                                        {
                                          className: "empty",
                                          children: "You are all caught up.",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 182,
                                          columnNumber: 50,
                                        },
                                        this,
                                      )
                                    : null,
                                  s.jsxDEV(
                                    "div",
                                    {
                                      className: "panel-foot",
                                      children: s.jsxDEV(
                                        "button",
                                        {
                                          className: "link",
                                          onClick: () => {
                                            (u({
                                              type: "set",
                                              patch: {
                                                notifications:
                                                  l.notifications.map((k) => ({
                                                    ...k,
                                                    read: !0,
                                                  })),
                                              },
                                            }),
                                              P("bell"));
                                          },
                                          type: "button",
                                          children: "Mark all as read",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 184,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 183,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                lineNumber: 171,
                                columnNumber: 13,
                              },
                              this,
                            )
                          : null,
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 159,
                      columnNumber: 9,
                    },
                    this,
                  ),
                  i
                    ? s.jsxDEV(
                        "div",
                        {
                          className: "menu-anchor",
                          children: [
                            s.jsxDEV(
                              "button",
                              {
                                className: "chip session-chip",
                                "aria-label": "Login session details",
                                "aria-expanded": N === "session",
                                title: C
                                  ? `Online since ${Ae(i.session.loginAt)} — click for session details`
                                  : "Click for session details",
                                onClick: () =>
                                  P(N === "session" ? null : "session"),
                                type: "button",
                                children: [
                                  s.jsxDEV(
                                    "span",
                                    { className: `sdot${C ? "" : " off"}` },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 216,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                  s.jsxDEV(
                                    "span",
                                    {
                                      className: "session-chip-label",
                                      children: C ? "Online" : "Ended",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 217,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                  at(z),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                lineNumber: 204,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            N === "session"
                              ? s.jsxDEV(
                                  "div",
                                  {
                                    className: "menu",
                                    style: { width: 320 },
                                    children: [
                                      s.jsxDEV(
                                        "div",
                                        {
                                          className: "panel-head",
                                          children: [
                                            s.jsxDEV(
                                              "span",
                                              { children: "Session" },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 223,
                                                columnNumber: 19,
                                              },
                                              this,
                                            ),
                                            s.jsxDEV(
                                              "span",
                                              {
                                                style: {
                                                  fontSize: 11,
                                                  color: "var(--text-2)",
                                                  fontWeight: 400,
                                                },
                                                children: [
                                                  "Ref ",
                                                  i.session.id,
                                                ],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 224,
                                                columnNumber: 19,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 222,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                      te.map((k) =>
                                        s.jsxDEV(
                                          "div",
                                          {
                                            className: `notif${k.status === "Logged Out" ? " read" : ""}`,
                                            children: [
                                              s.jsxDEV(
                                                "span",
                                                { className: "dot" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                  lineNumber: 230,
                                                  columnNumber: 21,
                                                },
                                                this,
                                              ),
                                              s.jsxDEV(
                                                "span",
                                                {
                                                  children: [
                                                    s.jsxDEV(
                                                      "p",
                                                      {
                                                        children: ro(
                                                          k,
                                                          i.session.id,
                                                          z,
                                                        ),
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                        lineNumber: 232,
                                                        columnNumber: 23,
                                                      },
                                                      this,
                                                    ),
                                                    s.jsxDEV(
                                                      "time",
                                                      { children: so(k) },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                        lineNumber: 233,
                                                        columnNumber: 23,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                  lineNumber: 231,
                                                  columnNumber: 21,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          k.id,
                                          !0,
                                          {
                                            fileName:
                                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                            lineNumber: 229,
                                            columnNumber: 19,
                                          },
                                          this,
                                        ),
                                      ),
                                      s.jsxDEV(
                                        "div",
                                        {
                                          className: "panel-foot",
                                          children: s.jsxDEV(
                                            "span",
                                            {
                                              style: {
                                                fontSize: 11,
                                                color: "var(--muted)",
                                              },
                                              children:
                                                "Login and logout times are recorded by the server.",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                              lineNumber: 238,
                                              columnNumber: 19,
                                            },
                                            this,
                                          ),
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 237,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                    lineNumber: 221,
                                    columnNumber: 15,
                                  },
                                  this,
                                )
                              : null,
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                          lineNumber: 203,
                          columnNumber: 11,
                        },
                        this,
                      )
                    : null,
                  s.jsxDEV(
                    to,
                    {},
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 247,
                      columnNumber: 9,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      className: "menu-anchor",
                      children: [
                        s.jsxDEV(
                          "button",
                          {
                            className: "icon-btn",
                            "aria-label": "Account menu",
                            "aria-expanded": N === "avatar",
                            onClick: () => P(N === "avatar" ? null : "avatar"),
                            type: "button",
                            style: { width: "auto", borderRadius: 999 },
                            children: s.jsxDEV(
                              $t,
                              { name: a.name, seed: a.email, size: 32 },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                lineNumber: 258,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                            lineNumber: 250,
                            columnNumber: 11,
                          },
                          this,
                        ),
                        N === "avatar"
                          ? s.jsxDEV(
                              "div",
                              {
                                className: "menu",
                                children: [
                                  s.jsxDEV(
                                    "div",
                                    {
                                      className: "panel-head",
                                      style: {
                                        flexDirection: "column",
                                        alignItems: "flex-start",
                                        gap: 2,
                                      },
                                      children: [
                                        s.jsxDEV(
                                          "span",
                                          { children: a.name },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                            lineNumber: 263,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                        s.jsxDEV(
                                          "span",
                                          {
                                            style: {
                                              fontSize: 11,
                                              color: "var(--text-2)",
                                              fontWeight: 400,
                                            },
                                            children: a.email,
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                            lineNumber: 264,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 262,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                  s.jsxDEV(
                                    "button",
                                    {
                                      className: "menu-item",
                                      onClick: () => {
                                        (P(null), y(de["My Profile"]));
                                      },
                                      type: "button",
                                      children: [
                                        s.jsxDEV(
                                          I,
                                          { name: "user", size: 16 },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                            lineNumber: 274,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                        " My Profile",
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 266,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                  a.portal === "hr"
                                    ? s.jsxDEV(
                                        "button",
                                        {
                                          className: "menu-item",
                                          onClick: () => {
                                            (P(null), y(de.Settings));
                                          },
                                          type: "button",
                                          children: [
                                            s.jsxDEV(
                                              I,
                                              { name: "settings", size: 16 },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                                lineNumber: 285,
                                                columnNumber: 19,
                                              },
                                              this,
                                            ),
                                            " Settings",
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                          lineNumber: 277,
                                          columnNumber: 17,
                                        },
                                        this,
                                      )
                                    : null,
                                  s.jsxDEV(
                                    "button",
                                    {
                                      className: "menu-item",
                                      onClick: () => {
                                        (P(null), v(!0));
                                      },
                                      type: "button",
                                      children: [
                                        s.jsxDEV(
                                          I,
                                          { name: "logout", size: 16 },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                            lineNumber: 296,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                        " Log out",
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                      lineNumber: 288,
                                      columnNumber: 15,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                lineNumber: 261,
                                columnNumber: 13,
                              },
                              this,
                            )
                          : null,
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                      lineNumber: 249,
                      columnNumber: 9,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                lineNumber: 122,
                columnNumber: 7,
              },
              this,
            ),
            T
              ? s.jsxDEV(
                  "div",
                  {
                    className: "logout-scrim",
                    children: s.jsxDEV(
                      "div",
                      {
                        className: "logout-modal",
                        role: "dialog",
                        "aria-modal": "true",
                        "aria-label": "Confirm sign out",
                        children: [
                          s.jsxDEV(
                            "h2",
                            { children: "Sign out of the portal?" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                              lineNumber: 306,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          s.jsxDEV(
                            "p",
                            {
                              children:
                                "You will need to sign in again to access the HR workspace on this device.",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                              lineNumber: 307,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          s.jsxDEV(
                            "div",
                            {
                              className: "logout-actions",
                              children: [
                                s.jsxDEV(
                                  "button",
                                  {
                                    className: "logout-cancel",
                                    onClick: () => v(!1),
                                    type: "button",
                                    children: "Stay signed in",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                    lineNumber: 309,
                                    columnNumber: 15,
                                  },
                                  this,
                                ),
                                s.jsxDEV(
                                  "button",
                                  {
                                    className: "logout-confirm",
                                    onClick: Z,
                                    type: "button",
                                    children: "Log out",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                                    lineNumber: 312,
                                    columnNumber: 15,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                              lineNumber: 308,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                        lineNumber: 305,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
                    lineNumber: 304,
                    columnNumber: 9,
                  },
                  this,
                )
              : null,
          ],
        },
        void 0,
        !0,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/Topbar.tsx",
          lineNumber: 108,
          columnNumber: 5,
        },
        this,
      )
    : null;
}
function ro(e, t, a) {
  return e.status === "Active" && e.id === t
    ? `Online — working ${at(a)}`
    : e.status === "Active"
      ? "Online"
      : `Logged out — worked ${at(e.durationMs ?? 0)}`;
}
function so(e) {
  const t = `${wt(e.loginAt)} · ${Ae(e.loginAt)}`;
  return e.logoutAt == null
    ? `Login ${t}`
    : ie(new Date(e.loginAt)) === ie(new Date(e.logoutAt))
      ? `${t} – ${Ae(e.logoutAt)}`
      : `${t} → ${wt(e.logoutAt)} ${Ae(e.logoutAt)}`;
}
function mr(e) {
  const t = String(e ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
function sc(e) {
  return e.map((t) => t.map(mr).join(",")).join(`\r
`);
}
function no(e) {
  const t = [];
  return (
    e.querySelectorAll("tr").forEach((a) => {
      const r = a.querySelectorAll("th,td");
      if (!r.length) return;
      const n = [];
      (r.forEach((i) => n.push(mr(i.innerText))), t.push(n.join(",")));
    }),
    t.join(`\r
`)
  );
}
function io(e, t) {
  const a = e.replace(/[^a-z0-9._-]+/gi, "_").toLowerCase(),
    r = a.endsWith(".csv") ? a : `${a}.csv`;
  try {
    const n = new Blob([`\uFEFF${t}`], { type: "text/csv;charset=utf-8;" }),
      i = URL.createObjectURL(n),
      l = document.createElement("a");
    ((l.href = i),
      (l.download = r),
      document.body.appendChild(l),
      l.click(),
      setTimeout(() => {
        (URL.revokeObjectURL(i), l.remove());
      }, 200));
  } catch {
    const n = document.createElement("a");
    ((n.href = `data:text/csv;charset=utf-8,${encodeURIComponent(t)}`),
      (n.download = r),
      document.body.appendChild(n),
      n.click(),
      n.remove());
  }
}
function oo(e, t) {
  return e ? (io(t, no(e)), !0) : !1;
}
const lo = [
  {
    title: "Role-based portals",
    body: "Sign in as HR Admin, Manager or Employee — the sidebar, salary data and actions adapt to each role.",
  },
  {
    title: "Leave & attendance calendar",
    body: "A real month grid with holidays, approval states and a one-click leave application with working-day validation.",
  },
  {
    title: "Payroll in-hand only",
    body: "Monthly payroll runs, payslips with an earnings/deductions split, salary structure and history — no CTC noise.",
  },
  {
    title: "Analytics you can drill into",
    body: "Filter by department, period and status, click any bar to drill in, then export the detail table to CSV.",
  },
  {
    title: "Workspace extras",
    body: "My Profile self-service, Notice Board, HR Helpdesk, Leave Approvals, Org Chart and Offboarding checklists.",
  },
];
function co() {
  const { toast: e } = Oe(),
    [t, a] = c.useState(!1),
    r = () => {
      const n = Array.from(document.querySelectorAll("table.data")).find(
        (i) => i.offsetParent !== null,
      );
      if (!n) {
        e(
          "Open a table view (Employees, Payroll, Reports…) to export it.",
          "error",
        );
        return;
      }
      (oo(n, `cyethack_export_${new Date().toISOString().slice(0, 10)}`),
        e("CSV exported for the table on screen.", "success"));
    };
  return s.jsxDEV(
    s.Fragment,
    {
      children: [
        s.jsxDEV(
          "div",
          {
            className: "floating-actions",
            children: [
              s.jsxDEV(
                "button",
                {
                  onClick: r,
                  type: "button",
                  title: "Export the visible table as CSV",
                  children: [
                    s.jsxDEV(
                      I,
                      { name: "download", size: 14 },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                        lineNumber: 54,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    " Export CSV",
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                  lineNumber: 53,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                "button",
                {
                  onClick: () => a(!0),
                  type: "button",
                  title: "What's new in this portal",
                  children: [
                    s.jsxDEV(
                      I,
                      { name: "sparkles", size: 14 },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                        lineNumber: 57,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    " What's new",
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                  lineNumber: 56,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
            lineNumber: 52,
            columnNumber: 7,
          },
          this,
        ),
        t
          ? s.jsxDEV(
              dr,
              {
                title: "What's new in the portal",
                onClose: () => a(!1),
                large: !0,
                children: s.jsxDEV(
                  "div",
                  {
                    style: {
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    },
                    children: lo.map((n) =>
                      s.jsxDEV(
                        "div",
                        {
                          className: "ann",
                          children: [
                            s.jsxDEV(
                              "b",
                              { children: n.title },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                                lineNumber: 65,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "p",
                              {
                                style: { whiteSpace: "normal" },
                                children: n.body,
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                                lineNumber: 66,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        n.title,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                          lineNumber: 64,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    ),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                    lineNumber: 62,
                    columnNumber: 11,
                  },
                  this,
                ),
              },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
                lineNumber: 61,
                columnNumber: 9,
              },
              this,
            )
          : null,
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/FloatingActions.tsx",
      lineNumber: 51,
      columnNumber: 5,
    },
    this,
  );
}
function uo({ checkedInToday: e, hasOpenSession: t, onCheckInComplete: a }) {
  const { toast: r } = Oe(),
    [n, i] = c.useState(!1),
    [l, u] = c.useState(""),
    [d, m] = c.useState(!1),
    [b, y] = c.useState(!1),
    N = Intl.DateTimeFormat().resolvedOptions().timeZone,
    P = c.useCallback(async () => {
      if (n) return;
      if ((i(!0), y(!0), u(""), m(!1), !navigator.geolocation)) {
        (m(!0), i(!1), y(!1));
        return;
      }
      let T = null,
        v = null,
        E = null;
      const h = xs();
      if (h) ((T = h.lat), (v = h.lng), (E = h.accuracy));
      else {
        const g = await Ba(8e3);
        if (!g.point) {
          (y(!1), i(!1));
          const C =
            g.reason === "denied"
              ? "Location permission was denied. Enable it in your browser (site settings → Location → Allow) and retry."
              : g.reason === "timeout"
                ? "Location timed out. Make sure location is enabled and you have a clear view of the sky / Wi-Fi, then retry."
                : "Location is unavailable on this device.";
          (m(!0),
            u(C),
            r(
              g.reason === "denied"
                ? "Location permission required"
                : "Could not obtain location",
              "error",
            ));
          return;
        }
        ((T = g.point.lat), (v = g.point.lng), (E = g.point.accuracy));
      }
      try {
        (await fs({
          consentGiven: !0,
          lat: T,
          lng: v,
          accuracy: E,
          clientTimestamp: new Date().toISOString(),
          timezone: N,
        }),
          r("Checked in — location recorded.", "success"),
          a());
      } catch (g) {
        (y(!1), i(!1), u(ys(g)), r("Check-in failed", "error"));
        return;
      }
      (y(!1), i(!1), a());
    }, [n, N, a]);
  return e
    ? (a(), null)
    : s.jsxDEV(
        dr,
        {
          title: "Mandatory check-in",
          onClose: () => {},
          large: !0,
          className: "attendance-gate",
          children: s.jsxDEV(
            "div",
            {
              style: {
                display: "flex",
                flexDirection: "column",
                gap: 16,
                maxWidth: 460,
                margin: "0 auto",
              },
              children: [
                s.jsxDEV(
                  "div",
                  {
                    style: { display: "flex", alignItems: "center", gap: 10 },
                    children: [
                      s.jsxDEV(
                        I,
                        {
                          name: "userCheck",
                          size: 24,
                          style: { color: "#2563eb" },
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 127,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "h2",
                        {
                          style: { margin: 0, fontSize: 18 },
                          children: "Check in before using the portal",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 128,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                    lineNumber: 126,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    style: {
                      fontSize: 14.5,
                      color: "var(--text-2)",
                      lineHeight: 1.6,
                    },
                    children: [
                      s.jsxDEV(
                        "p",
                        {
                          children: [
                            "Attendance is mandatory. Before you can access the HR portal you must check in today (",
                            Ne(),
                            "). We record:",
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 132,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "ul",
                        {
                          style: {
                            margin: 8,
                            paddingLeft: 20,
                            color: "var(--text-2)",
                          },
                          children: [
                            s.jsxDEV(
                              "li",
                              {
                                children:
                                  "Check-in time (server clock) and your location at check-in",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                                lineNumber: 137,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "li",
                              {
                                children:
                                  "Tab visibility / focus while the portal is open (active vs paused time)",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                                lineNumber: 138,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "li",
                              { children: "IP address and user agent" },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                                lineNumber: 139,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 136,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "p",
                        {
                          style: { marginTop: 10 },
                          children:
                            "Nothing is tracked in the background — only this tab’s visibility and location at check-in / check-out are recorded.",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 141,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                    lineNumber: 131,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    style: {
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      marginTop: 8,
                    },
                    children: [
                      s.jsxDEV(
                        "input",
                        {
                          id: "att-consent",
                          type: "checkbox",
                          defaultChecked: !0,
                          readOnly: !0,
                          style: { accentColor: "#2563eb" },
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 149,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "label",
                        {
                          htmlFor: "att-consent",
                          style: {
                            fontSize: 13.5,
                            color: "var(--text-2)",
                            cursor: "pointer",
                            userSelect: "none",
                          },
                          children:
                            "I consent to the above being recorded for today’s attendance.",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                          lineNumber: 156,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                    lineNumber: 148,
                    columnNumber: 9,
                  },
                  this,
                ),
                (d || l) &&
                  s.jsxDEV(
                    "div",
                    {
                      style: {
                        padding: 12,
                        background: "#fef3f2",
                        border: "1px solid #ef4444",
                        borderRadius: 8,
                        fontSize: 13,
                        color: "#b91c1c",
                      },
                      children: [
                        s.jsxDEV(
                          I,
                          {
                            name: "alertCircle",
                            size: 16,
                            style: { marginRight: 8 },
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                            lineNumber: 166,
                            columnNumber: 13,
                          },
                          this,
                        ),
                        l ||
                          "Location permission was denied or unavailable. Attendance is NOT marked.",
                        s.jsxDEV(
                          "button",
                          {
                            onClick: () => {
                              (m(!1), u(""), i(!1), y(!1), P());
                            },
                            className: "btn btn-outline btn-sm",
                            type: "button",
                            style: { marginLeft: 10 },
                            children: "Retry",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                            lineNumber: 168,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                      lineNumber: 165,
                      columnNumber: 11,
                    },
                    this,
                  ),
                s.jsxDEV(
                  "div",
                  {
                    style: {
                      marginTop: 20,
                      display: "flex",
                      gap: 10,
                      justifyContent: "flex-end",
                    },
                    children: s.jsxDEV(
                      "button",
                      {
                        className: "btn btn-primary",
                        onClick: P,
                        disabled: n,
                        type: "button",
                        children: n
                          ? b
                            ? "Locating…"
                            : "Checking in…"
                          : "Check in now",
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                        lineNumber: 186,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                    lineNumber: 185,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "p",
                  {
                    style: {
                      fontSize: 12.5,
                      color: "var(--muted)",
                      marginTop: 10,
                    },
                    children:
                      "The portal stays blocked until check-in is complete. Location can be spoofed by a determined user — treat geolocation as a signal, not proof of presence.",
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
                    lineNumber: 196,
                    columnNumber: 9,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
              lineNumber: 125,
              columnNumber: 7,
            },
            this,
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/attendance/AttendanceGate.tsx",
          lineNumber: 119,
          columnNumber: 5,
        },
        this,
      );
}
const pr = "cyethackHRM.rail";
class mo extends Fr.Component {
  constructor(t) {
    (super(t), (this.state = { hasError: !1, error: null }));
  }
  static getDerivedStateFromError(t) {
    return { hasError: !0, error: t };
  }
  componentDidCatch(t, a) {
    console.error(
      "[ErrorBoundary] route component threw:",
      t,
      a.componentStack,
    );
  }
  render() {
    return this.state.hasError && this.state.error
      ? s.jsxDEV(
          "div",
          {
            className: "app",
            style: {
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100vh",
              padding: 24,
            },
            children: s.jsxDEV(
              "div",
              {
                className: "card",
                style: { maxWidth: 560, textAlign: "center" },
                children: [
                  s.jsxDEV(
                    "div",
                    {
                      className: "card-head",
                      children: [
                        s.jsxDEV(
                          "h2",
                          { children: "Something went wrong" },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                            lineNumber: 45,
                            columnNumber: 15,
                          },
                          this,
                        ),
                        s.jsxDEV(
                          "div",
                          {
                            className: "sub",
                            children:
                              "A page component failed to render. Your session and navigation are unaffected.",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                            lineNumber: 46,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                      lineNumber: 44,
                      columnNumber: 13,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      style: {
                        padding: 20,
                        color: "var(--text-2)",
                        fontSize: 13,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      },
                      children: this.state.error.message,
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                      lineNumber: 48,
                      columnNumber: 13,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      className: "card-foot",
                      style: { marginTop: 16 },
                      children: [
                        s.jsxDEV(
                          "button",
                          {
                            className: "btn btn-primary",
                            onClick: () => window.location.reload(),
                            type: "button",
                            children: "Reload page",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                            lineNumber: 50,
                            columnNumber: 15,
                          },
                          this,
                        ),
                        s.jsxDEV(
                          "button",
                          {
                            className: "btn btn-outline",
                            onClick: () => (window.location.href = "/"),
                            type: "button",
                            children: "Go to dashboard",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                            lineNumber: 51,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                      lineNumber: 49,
                      columnNumber: 13,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                lineNumber: 43,
                columnNumber: 11,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
            lineNumber: 42,
            columnNumber: 9,
          },
          this,
        )
      : this.props.children;
  }
}
function po() {
  try {
    return window.localStorage.getItem(pr) === "1";
  } catch {
    return !1;
  }
}
function ho() {
  const { user: e } = ne(),
    [t, a] = c.useState(() => {
      try {
        return window.sessionStorage.getItem("cyethackHRM.welcomed") === "1";
      } catch {
        return !1;
      }
    });
  if (t || !e) return null;
  const r = () => {
      a(!0);
      try {
        window.sessionStorage.setItem("cyethackHRM.welcomed", "1");
      } catch {}
    },
    n = {
      hr: {
        title: `Welcome back, ${e.name} — this is your HR command centre.`,
        bullets: [
          "Run payroll from Payroll → Processing, then issue payslips from the Payslips tab.",
          "Approve or reject leave from Leave Approvals; the calendar updates instantly.",
          "Filter Analytics by department and export any table to CSV with the button bottom-left.",
        ],
      },
      manager: {
        title: `Welcome back, ${e.name} — here is your team view.`,
        bullets: [
          "Employees shows only your team, with attendance and leave in one place.",
          "Leave Approvals lists every request waiting on your decision.",
          "Projects and Performance track delivery and reviews for your reports.",
        ],
      },
      employee: {
        title: `Welcome back, ${e.name}.`,
        bullets: [
          "Apply for leave from My Leave — pick a date on the calendar or use the button.",
          "My Attendance shows your month at a glance; attendance is read-only by design.",
          "My Payroll holds your payslips and salary structure.",
        ],
      },
    },
    i = n[e.portal] ?? n.employee;
  return s.jsxDEV(
    "div",
    {
      className: "welcome-bar",
      children: [
        s.jsxDEV(
          "span",
          {
            className: "ic",
            children: s.jsxDEV(
              I,
              { name: "sparkles", size: 18 },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                lineNumber: 120,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
            lineNumber: 119,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "div",
          {
            children: [
              s.jsxDEV(
                "h3",
                { children: i.title },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                  lineNumber: 123,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                "ul",
                {
                  children: i.bullets.map((l) =>
                    s.jsxDEV(
                      "li",
                      { children: l },
                      l,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                        lineNumber: 126,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  ),
                },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                  lineNumber: 124,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
            lineNumber: 122,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "button",
          {
            className: "icon-btn x",
            onClick: r,
            "aria-label": "Dismiss welcome note",
            type: "button",
            children: s.jsxDEV(
              I,
              { name: "x", size: 16 },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                lineNumber: 131,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
            lineNumber: 130,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
      lineNumber: 118,
      columnNumber: 5,
    },
    this,
  );
}
function fo() {
  const e = Mt(),
    {
      user: t,
      status: a,
      checkedInToday: r,
      hasOpenSession: n,
      fetchAttendanceState: i,
    } = ne(),
    l = c.useRef(null),
    [u, d] = c.useState(po),
    [m, b] = c.useState(!1);
  c.useEffect(() => {
    t && i();
  }, [t, i]);
  const y = Zr[e.pathname] ?? "Dashboard",
    N = t ? Ia(t.portal, y) : y;
  return (
    c.useEffect(() => {
      document.body.classList.toggle("rail", u);
      try {
        window.localStorage.setItem(pr, u ? "1" : "0");
      } catch {}
    }, [u]),
    c.useEffect(() => {
      document.body.classList.toggle("drawer-open", m);
    }, [m]),
    c.useEffect(() => {
      var P;
      (b(!1), (P = l.current) == null || P.scrollTo({ top: 0 }));
    }, [e.pathname]),
    s.jsxDEV(
      "div",
      {
        className: "app",
        children: [
          s.jsxDEV(
            "a",
            {
              className: "skip-link",
              href: "#content",
              children: "Skip to content",
            },
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
              lineNumber: 174,
              columnNumber: 7,
            },
            this,
          ),
          s.jsxDEV(
            Zi,
            {
              rail: u,
              onToggleRail: () => d((P) => !P),
              onNavigate: () => b(!1),
            },
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
              lineNumber: 177,
              columnNumber: 7,
            },
            this,
          ),
          s.jsxDEV(
            "div",
            {
              className: "main",
              children: [
                s.jsxDEV(
                  ao,
                  { page: N, onOpenDrawer: () => b(!0) },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                    lineNumber: 179,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "main",
                  {
                    className: "content",
                    id: "content",
                    ref: l,
                    tabIndex: -1,
                    children: [
                      s.jsxDEV(
                        ho,
                        {},
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                          lineNumber: 181,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        mo,
                        {
                          children: s.jsxDEV(
                            Da,
                            {},
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                              lineNumber: 182,
                              columnNumber: 26,
                            },
                            this,
                          ),
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                          lineNumber: 182,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                    lineNumber: 180,
                    columnNumber: 9,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
              lineNumber: 178,
              columnNumber: 7,
            },
            this,
          ),
          m
            ? s.jsxDEV(
                "div",
                {
                  className: "mobile-scrim",
                  onClick: () => b(!1),
                  "aria-hidden": "true",
                },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                  lineNumber: 185,
                  columnNumber: 17,
                },
                this,
              )
            : null,
          s.jsxDEV(
            co,
            {},
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
              lineNumber: 186,
              columnNumber: 7,
            },
            this,
          ),
          t && a === "authenticated" && !r
            ? s.jsxDEV(
                uo,
                {
                  checkedInToday: r,
                  hasOpenSession: n,
                  onCheckInComplete: () => void i(),
                },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
                  lineNumber: 190,
                  columnNumber: 9,
                },
                this,
              )
            : null,
        ],
      },
      void 0,
      !0,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/components/layout/AppShell.tsx",
        lineNumber: 173,
        columnNumber: 5,
      },
      this,
    )
  );
}
function yo() {
  const { user: e, status: t, login: a } = ne(),
    r = nt(),
    [n, i] = c.useState(""),
    [l, u] = c.useState(""),
    [d, m] = c.useState(!1),
    [b, y] = c.useState(!0),
    [N, P] = c.useState(""),
    [T, v] = c.useState(!1),
    E = !1;
  if (t === "authenticated" && e)
    return s.jsxDEV(
      Xe,
      { to: "/", replace: !0 },
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
        lineNumber: 27,
        columnNumber: 50,
      },
      this,
    );
  const h = async (g) => {
    if ((g.preventDefault(), P(""), !n.trim() || !l)) {
      P("Enter your email and password to continue.");
      return;
    }
    v(!0);
    try {
      (await a(n, l, b), r("/", { replace: !0 }));
    } catch (C) {
      P(C instanceof Error ? C.message : "Sign-in failed. Please try again.");
    } finally {
      v(!1);
    }
  };
  return s.jsxDEV(
    "div",
    {
      className: "auth-container",
      children: s.jsxDEV(
        "form",
        {
          className: "auth-card",
          onSubmit: h,
          children: [
            s.jsxDEV(
              "div",
              {
                className: "auth-brand",
                children: [
                  s.jsxDEV(
                    "img",
                    { src: ot, alt: "" },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 51,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "span",
                    { className: "nm", children: "CYETHACK" },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 52,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "span",
                    {
                      className: "sl",
                      children: "HRM Portal — HR · Manager · Employee",
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 53,
                      columnNumber: 11,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 50,
                columnNumber: 9,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              { className: "auth-title", children: "Sign in to continue" },
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 55,
                columnNumber: 9,
              },
              this,
            ),
            E,
            N
              ? s.jsxDEV(
                  "div",
                  { className: "auth-error", role: "alert", children: N },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                    lineNumber: 61,
                    columnNumber: 11,
                  },
                  this,
                )
              : null,
            s.jsxDEV(
              "div",
              {
                className: "auth-field",
                children: [
                  s.jsxDEV(
                    "label",
                    {
                      htmlFor: "loginEmail",
                      children: "Work email or username",
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 67,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      className: "auth-inwrap",
                      children: s.jsxDEV(
                        "input",
                        {
                          id: "loginEmail",
                          type: "email",
                          autoComplete: "username",
                          value: n,
                          className: N ? "invalid" : "",
                          onChange: (g) => i(g.target.value),
                          placeholder: "name@cyethack.com",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                          lineNumber: 69,
                          columnNumber: 13,
                        },
                        this,
                      ),
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 68,
                      columnNumber: 11,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 66,
                columnNumber: 9,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              {
                className: "auth-field",
                children: [
                  s.jsxDEV(
                    "label",
                    { htmlFor: "loginPassword", children: "Password" },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 82,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "div",
                    {
                      className: "auth-inwrap",
                      children: [
                        s.jsxDEV(
                          "input",
                          {
                            id: "loginPassword",
                            type: d ? "text" : "password",
                            autoComplete: "current-password",
                            value: l,
                            className: N ? "invalid" : "",
                            onChange: (g) => u(g.target.value),
                            placeholder: "••••••••",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                            lineNumber: 84,
                            columnNumber: 13,
                          },
                          this,
                        ),
                        s.jsxDEV(
                          "button",
                          {
                            className: "auth-toggle",
                            type: "button",
                            onClick: () => m((g) => !g),
                            children: d ? "Hide" : "Show",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                            lineNumber: 93,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 83,
                      columnNumber: 11,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 81,
                columnNumber: 9,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              {
                className: "auth-row",
                children: [
                  s.jsxDEV(
                    "label",
                    {
                      className: "auth-remember",
                      children: [
                        s.jsxDEV(
                          "input",
                          {
                            type: "checkbox",
                            checked: b,
                            onChange: (g) => y(g.target.checked),
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                            lineNumber: 101,
                            columnNumber: 13,
                          },
                          this,
                        ),
                        "Keep me signed in",
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 100,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  s.jsxDEV(
                    "span",
                    {
                      className: "auth-hint",
                      children: "Session lasts 12 hours",
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 104,
                      columnNumber: 11,
                    },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 99,
                columnNumber: 9,
              },
              this,
            ),
            s.jsxDEV(
              "button",
              {
                className: "btn btn-primary auth-btn",
                type: "submit",
                disabled: T,
                children: [
                  T ? "Signing in…" : "Sign in",
                  T
                    ? null
                    : s.jsxDEV(
                        I,
                        { name: "chevronRight", size: 16 },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                          lineNumber: 109,
                          columnNumber: 20,
                        },
                        this,
                      ),
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 107,
                columnNumber: 9,
              },
              this,
            ),
            s.jsxDEV(
              "div",
              {
                className: "auth-hint",
                style: {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  marginTop: 10,
                },
                children: [
                  s.jsxDEV(
                    I,
                    { name: "mapPin", size: 13 },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                      lineNumber: 116,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  " Sign-ins record your location only if the browser allows — never in the background",
                ],
              },
              void 0,
              !0,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
                lineNumber: 112,
                columnNumber: 9,
              },
              this,
            ),
            E,
          ],
        },
        void 0,
        !0,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
          lineNumber: 49,
          columnNumber: 7,
        },
        this,
      ),
    },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/Login.tsx",
      lineNumber: 48,
      columnNumber: 5,
    },
    this,
  );
}
async function go(e) {
  return x("POST", "/api/auth/change-password", e);
}
function bo({ redirectTo: e }) {
  const { user: t, login: a, logout: r } = ne(),
    { toast: n } = Oe(),
    i = nt(),
    l = c.useRef(!1),
    [u, d] = c.useState(""),
    [m, b] = c.useState(""),
    [y, N] = c.useState(""),
    [P, T] = c.useState(!1),
    [v, E] = c.useState(!1),
    [h, g] = c.useState(!1),
    [C, D] = c.useState({}),
    [z, te] = c.useState(""),
    [S, _] = c.useState(!1),
    Z = [
      m.length >= 12,
      /[A-Za-z]/.test(m),
      /[0-9]/.test(m),
      /[^A-Za-z0-9]/.test(m),
    ],
    k = Z.filter(Boolean).length,
    $ = m ? (k === 4 ? "Strong" : k >= 2 ? "Fair" : "Weak") : "Not set",
    X = async (U) => {
      if ((U.preventDefault(), l.current)) return;
      if ((te(""), D({}), !t)) {
        i("/login", { replace: !0 });
        return;
      }
      const j = {};
      if (
        (u || (j.currentPassword = "Enter your current temporary password."),
        m
          ? m.length < 12
            ? (j.newPassword = "Use at least 12 characters.")
            : /[A-Za-z]/.test(m)
              ? /[0-9]/.test(m)
                ? /[^A-Za-z0-9]/.test(m) ||
                  (j.newPassword = "Include at least one special character.")
                : (j.newPassword = "Include at least one number.")
              : (j.newPassword = "Include at least one letter.")
          : (j.newPassword = "Enter a new password."),
        m &&
          m === u &&
          (j.newPassword =
            "Your new password must differ from the current password."),
        y
          ? m !== y && (j.confirmPassword = "The passwords do not match.")
          : (j.confirmPassword = "Confirm your new password."),
        Object.keys(j).length > 0)
      ) {
        D(j);
        return;
      }
      ((l.current = !0), _(!0));
      try {
        (await go({ currentPassword: u, newPassword: m, confirmPassword: y }),
          d(""),
          b(""),
          N(""));
        try {
          await a(t.email, m, !1);
        } catch {
          (await r(),
            n(
              "Your password was changed. Sign in with your new password to continue.",
              "success",
            ),
            i("/login", { replace: !0 }));
          return;
        }
        (n("Your password has been changed successfully.", "success"),
          i(e ?? "/", { replace: !0 }));
      } catch (le) {
        te(
          le instanceof Error
            ? le.message
            : "Password change failed. Please try again.",
        );
      } finally {
        ((l.current = !1), _(!1));
      }
    };
  return t
    ? s.jsxDEV(
        "div",
        {
          className: "auth-container",
          children: s.jsxDEV(
            "form",
            {
              className: "auth-card",
              onSubmit: X,
              noValidate: !0,
              children: [
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-brand",
                    children: [
                      s.jsxDEV(
                        "img",
                        { src: ot, alt: "" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 121,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "span",
                        { className: "nm", children: "CYETHACK" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 122,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "span",
                        { className: "sl", children: "HRM Portal" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 123,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 120,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-title",
                    children: "Change Your Temporary Password",
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 125,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-sub",
                    children:
                      "Your account is using a temporary password. Please create a new password to continue.",
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 126,
                    columnNumber: 9,
                  },
                  this,
                ),
                z
                  ? s.jsxDEV(
                      "div",
                      { className: "auth-error", role: "alert", children: z },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                        lineNumber: 130,
                        columnNumber: 18,
                      },
                      this,
                    )
                  : null,
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-field",
                    children: [
                      s.jsxDEV(
                        "label",
                        {
                          htmlFor: "cpwCurrent",
                          children: "Current Temporary Password",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 133,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "div",
                        {
                          className: "auth-inwrap",
                          children: [
                            s.jsxDEV(
                              "input",
                              {
                                id: "cpwCurrent",
                                type: P ? "text" : "password",
                                autoComplete: "current-password",
                                value: u,
                                className: C.currentPassword ? "invalid" : "",
                                "aria-invalid": !!C.currentPassword,
                                "aria-describedby": C.currentPassword
                                  ? "cpwCurrentError"
                                  : void 0,
                                onChange: (U) => {
                                  (d(U.target.value),
                                    D((j) => ({
                                      ...j,
                                      currentPassword: void 0,
                                    })));
                                },
                                placeholder: "Enter your current password",
                                disabled: S,
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 135,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "button",
                              {
                                className: "auth-toggle",
                                type: "button",
                                onClick: () => T((U) => !U),
                                "aria-label": P
                                  ? "Hide current password"
                                  : "Show current password",
                                children: P ? "Hide" : "Show",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 150,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 134,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      C.currentPassword
                        ? s.jsxDEV(
                            "div",
                            {
                              id: "cpwCurrentError",
                              className: "auth-error",
                              role: "alert",
                              children: C.currentPassword,
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                              lineNumber: 159,
                              columnNumber: 42,
                            },
                            this,
                          )
                        : null,
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 132,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-field",
                    children: [
                      s.jsxDEV(
                        "label",
                        { htmlFor: "cpwNew", children: "New Password" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 163,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "div",
                        {
                          className: "auth-inwrap",
                          children: [
                            s.jsxDEV(
                              "input",
                              {
                                id: "cpwNew",
                                type: v ? "text" : "password",
                                autoComplete: "new-password",
                                value: m,
                                className: C.newPassword ? "invalid" : "",
                                "aria-invalid": !!C.newPassword,
                                "aria-describedby": C.newPassword
                                  ? "cpwNewError"
                                  : "cpwStrength",
                                onChange: (U) => {
                                  (b(U.target.value),
                                    D((j) => ({
                                      ...j,
                                      newPassword: void 0,
                                      confirmPassword: void 0,
                                    })));
                                },
                                placeholder: "Create a new password",
                                disabled: S,
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 165,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "button",
                              {
                                className: "auth-toggle",
                                type: "button",
                                onClick: () => E((U) => !U),
                                "aria-label": v
                                  ? "Hide new password"
                                  : "Show new password",
                                children: v ? "Hide" : "Show",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 180,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 164,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "div",
                        {
                          id: "cpwStrength",
                          role: "meter",
                          "aria-valuemin": 0,
                          "aria-valuemax": 4,
                          "aria-valuenow": k,
                          "aria-label": `Password strength: ${$}`,
                          children: [
                            s.jsxDEV(
                              "div",
                              {
                                style: {
                                  display: "flex",
                                  gap: 4,
                                  marginTop: 8,
                                },
                                children: Z.map((U, j) =>
                                  s.jsxDEV(
                                    "span",
                                    {
                                      "aria-hidden": "true",
                                      style: {
                                        height: 4,
                                        flex: 1,
                                        borderRadius: 4,
                                        background: U
                                          ? "var(--teal-strong)"
                                          : "var(--border)",
                                      },
                                    },
                                    j,
                                    !1,
                                    {
                                      fileName:
                                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                      lineNumber: 192,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                ),
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 190,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "small",
                              {
                                style: {
                                  display: "block",
                                  marginTop: 5,
                                  color: "var(--text-2)",
                                },
                                children: [
                                  "Password strength: ",
                                  $,
                                  ". Use at least 12 characters with a letter, number, and special character.",
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 204,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 189,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      C.newPassword
                        ? s.jsxDEV(
                            "div",
                            {
                              id: "cpwNewError",
                              className: "auth-error",
                              role: "alert",
                              children: C.newPassword,
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                              lineNumber: 208,
                              columnNumber: 38,
                            },
                            this,
                          )
                        : null,
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 162,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "div",
                  {
                    className: "auth-field",
                    children: [
                      s.jsxDEV(
                        "label",
                        {
                          htmlFor: "cpwConfirm",
                          children: "Confirm New Password",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 212,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      s.jsxDEV(
                        "div",
                        {
                          className: "auth-inwrap",
                          children: [
                            s.jsxDEV(
                              "input",
                              {
                                id: "cpwConfirm",
                                type: h ? "text" : "password",
                                autoComplete: "new-password",
                                value: y,
                                className: C.confirmPassword ? "invalid" : "",
                                "aria-invalid": !!C.confirmPassword,
                                "aria-describedby": C.confirmPassword
                                  ? "cpwConfirmError"
                                  : void 0,
                                onChange: (U) => {
                                  (N(U.target.value),
                                    D((j) => ({
                                      ...j,
                                      confirmPassword: void 0,
                                    })));
                                },
                                placeholder: "Re-enter your new password",
                                disabled: S,
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 214,
                                columnNumber: 13,
                              },
                              this,
                            ),
                            s.jsxDEV(
                              "button",
                              {
                                className: "auth-toggle",
                                type: "button",
                                onClick: () => g((U) => !U),
                                "aria-label": h
                                  ? "Hide confirmation password"
                                  : "Show confirmation password",
                                children: h ? "Hide" : "Show",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                                lineNumber: 229,
                                columnNumber: 13,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                          lineNumber: 213,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      C.confirmPassword
                        ? s.jsxDEV(
                            "div",
                            {
                              id: "cpwConfirmError",
                              className: "auth-error",
                              role: "alert",
                              children: C.confirmPassword,
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                              lineNumber: 238,
                              columnNumber: 42,
                            },
                            this,
                          )
                        : null,
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 211,
                    columnNumber: 9,
                  },
                  this,
                ),
                s.jsxDEV(
                  "button",
                  {
                    className: "btn btn-primary auth-btn",
                    type: "submit",
                    disabled: S,
                    children: [
                      S ? "Changing password…" : "Change Password",
                      S
                        ? null
                        : s.jsxDEV(
                            I,
                            { name: "chevronRight", size: 16 },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                              lineNumber: 243,
                              columnNumber: 20,
                            },
                            this,
                          ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
                    lineNumber: 241,
                    columnNumber: 9,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
              lineNumber: 119,
              columnNumber: 7,
            },
            this,
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
          lineNumber: 118,
          columnNumber: 5,
        },
        this,
      )
    : s.jsxDEV(
        Xe,
        { to: "/login", replace: !0 },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/features/auth/ChangePassword.tsx",
          lineNumber: 115,
          columnNumber: 21,
        },
        this,
      );
}
function vo() {
  const { pathname: e } = Mt();
  return s.jsxDEV(
    "section",
    {
      className: "card",
      style: { maxWidth: 560, margin: "48px auto" },
      children: s.jsxDEV(
        ur,
        {
          icon: "search",
          title: "That page does not exist",
          sub: `Nothing is routed to ${e}. Use the sidebar, or jump back to your dashboard below.`,
          action: s.jsxDEV(
            Ma,
            {
              className: "btn btn-primary",
              to: "/",
              children: "Back to Dashboard",
            },
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/NotFound.tsx",
              lineNumber: 18,
              columnNumber: 11,
            },
            this,
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/NotFound.tsx",
          lineNumber: 13,
          columnNumber: 7,
        },
        this,
      ),
    },
    void 0,
    !1,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/NotFound.tsx",
      lineNumber: 12,
      columnNumber: 5,
    },
    this,
  );
}
function No() {
  return s.jsxDEV(
    "div",
    {
      className: "boot-splash",
      role: "status",
      "aria-label": "Restoring your session",
      children: [
        s.jsxDEV(
          "img",
          { src: ot, alt: "", style: { height: 42 } },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 35,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          { children: "Restoring your session…" },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 36,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          { className: "pulse", "aria-hidden": "true" },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 37,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
      lineNumber: 34,
      columnNumber: 5,
    },
    this,
  );
}
function Co() {
  const { status: e, user: t, mustChangePassword: a } = ne(),
    r = Mt();
  return e === "booting"
    ? s.jsxDEV(
        No,
        {},
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
          lineNumber: 50,
          columnNumber: 36,
        },
        this,
      )
    : e !== "authenticated" || !t
      ? s.jsxDEV(
          Xe,
          { to: "/login", replace: !0 },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 51,
            columnNumber: 51,
          },
          this,
        )
      : a && r.pathname !== "/change-password"
        ? s.jsxDEV(
            Xe,
            { to: "/change-password", replace: !0 },
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
              lineNumber: 53,
              columnNumber: 12,
            },
            this,
          )
        : s.jsxDEV(
            Da,
            {},
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
              lineNumber: 55,
              columnNumber: 10,
            },
            this,
          );
}
function Ra() {
  return s.jsxDEV(
    "div",
    {
      className: "auth-shell",
      style: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
      },
      children: [
        s.jsxDEV(
          "span",
          {
            style: { fontSize: 14, color: "var(--text-2)" },
            children: "Loading…",
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 63,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          "span",
          {
            className: "pulse",
            "aria-hidden": "true",
            style: {
              display: "inline-block",
              width: 120,
              height: 14,
              background: "var(--surface)",
              borderRadius: 6,
            },
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 64,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
      lineNumber: 62,
      columnNumber: 5,
    },
    this,
  );
}
const ko = c.lazy(() =>
    V(
      () => import("./Dashboard-DsyxA2IP.js"),
      __vite__mapDeps([0, 1, 2, 3]),
    ).then((e) => ({ default: e.DashboardPage })),
  ),
  xo = c.lazy(() =>
    V(
      () => import("./EmployeesPage-1CSQe3Ud.js"),
      __vite__mapDeps([4, 1, 5, 6, 7, 8]),
    ).then((e) => ({ default: e.EmployeesPage })),
  ),
  Po = c.lazy(() =>
    V(
      () => import("./AttendancePage-BTUn-HHk.js"),
      __vite__mapDeps([9, 1, 2]),
    ).then((e) => ({ default: e.AttendancePage })),
  ),
  wo = c.lazy(() =>
    V(() => import("./LeavePage-CFTqHLdC.js"), __vite__mapDeps([10, 1])).then(
      (e) => ({ default: e.LeavePage }),
    ),
  ),
  Eo = c.lazy(() =>
    V(() => import("./PayrollPage-BuUKhigp.js"), __vite__mapDeps([11, 1])).then(
      (e) => ({ default: e.PayrollPage }),
    ),
  ),
  So = c.lazy(() =>
    V(
      () => import("./RecruitmentPage-B1TKqRdo.js"),
      __vite__mapDeps([12, 1, 5, 13]),
    ).then((e) => ({ default: e.RecruitmentPage })),
  ),
  Ro = c.lazy(() =>
    V(
      () => import("./PerformancePage-C47IEo7a.js"),
      __vite__mapDeps([14, 1, 5]),
    ).then((e) => ({ default: e.PerformancePage })),
  ),
  Do = c.lazy(() =>
    V(
      () => import("./ProjectsPage-92gHx5y6.js"),
      __vite__mapDeps([15, 1, 5, 13]),
    ).then((e) => ({ default: e.ProjectsPage })),
  ),
  Mo = c.lazy(() =>
    V(
      () => import("./DocumentsPage-CwJh_-sJ.js"),
      __vite__mapDeps([16, 1, 5, 6, 17]),
    ).then((e) => ({ default: e.DocumentsPage })),
  ),
  Uo = c.lazy(() =>
    V(() => import("./ReportsPage-C0oYgzlu.js"), __vite__mapDeps([18, 1])).then(
      (e) => ({ default: e.ReportsPage }),
    ),
  ),
  To = c.lazy(() =>
    V(
      () => import("./AnalyticsPage-CsT_uPjq.js"),
      __vite__mapDeps([19, 1, 3]),
    ).then((e) => ({ default: e.AnalyticsPage })),
  ),
  _o = c.lazy(() =>
    V(
      () => import("./SettingsPage-COhWk3cL.js"),
      __vite__mapDeps([20, 1, 5, 8]),
    ).then((e) => ({ default: e.SettingsPage })),
  ),
  Ao = c.lazy(() =>
    V(
      () => import("./ProfilePage-CaOS8QWl.js"),
      __vite__mapDeps([21, 1, 17]),
    ).then((e) => ({ default: e.ProfilePage })),
  ),
  jo = c.lazy(() =>
    V(
      () => import("./NoticeBoardPage-BiNkopSn.js"),
      __vite__mapDeps([22, 1, 6]),
    ).then((e) => ({ default: e.NoticeBoardPage })),
  ),
  Ho = c.lazy(() =>
    V(
      () => import("./HelpdeskPage-DZwmRvqp.js"),
      __vite__mapDeps([23, 1, 6]),
    ).then((e) => ({ default: e.HelpdeskPage })),
  ),
  Io = c.lazy(() =>
    V(
      () => import("./LeaveApprovalsPage-ByfbsZ3Y.js"),
      __vite__mapDeps([24, 1]),
    ).then((e) => ({ default: e.LeaveApprovalsPage })),
  ),
  Vo = c.lazy(() =>
    V(
      () => import("./OrgChartPage-CiSKcWZ2.js"),
      __vite__mapDeps([25, 1]),
    ).then((e) => ({ default: e.OrgChartPage })),
  ),
  Oo = c.lazy(() =>
    V(
      () => import("./OffboardingPage-Cf3QO-SE.js"),
      __vite__mapDeps([26, 1]),
    ).then((e) => ({ default: e.OffboardingPage })),
  ),
  Lo = c.lazy(() =>
    V(
      () => import("./TransferTicketsPage-BGdWkRD3.js"),
      __vite__mapDeps([27, 1, 5, 28]),
    ).then((e) => ({ default: e.TransferTicketsPage })),
  );
c.lazy(() =>
  V(
    () => import("./HrTransferTicketsPage-Bwt2uite.js"),
    __vite__mapDeps([29, 1, 5, 28]),
  ).then((e) => ({ default: e.HrTransferTicketsPage })),
);
const $o = c.lazy(() =>
    V(
      () => import("./EmployeeTransferStatusPage-76SNlB1U.js"),
      __vite__mapDeps([30, 1, 5, 28]),
    ).then((e) => ({ default: e.EmployeeTransferStatusPage })),
  ),
  Yo = c.lazy(() =>
    V(
      () => import("./TransferTicketDetailPage-C8OC9L-i.js"),
      __vite__mapDeps([31, 1, 28]),
    ).then((e) => ({ default: e.TransferTicketDetailPage })),
  ),
  Bo = c.lazy(() =>
    V(
      () => import("./TeamTaskCalendarPage-CqbNsgPF.js"),
      __vite__mapDeps([32, 1, 6]),
    ).then((e) => ({ default: e.TeamTaskCalendarPage })),
  ),
  Fo = c.lazy(() =>
    V(() => import("./TodoPage-Dm0ICGH6.js"), __vite__mapDeps([33, 1])).then(
      (e) => ({ default: e.TodoPage }),
    ),
  ),
  Go = c.lazy(() =>
    V(
      () => import("./EmployeeProfilePage-pMGcGwQk.js"),
      __vite__mapDeps([34, 1, 7]),
    ).then((e) => ({ default: e.EmployeeProfilePage })),
  ),
  Jo = {
    Dashboard: s.jsxDEV(
      ko,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 138,
        columnNumber: 14,
      },
      void 0,
    ),
    Employees: s.jsxDEV(
      xo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 139,
        columnNumber: 14,
      },
      void 0,
    ),
    Attendance: s.jsxDEV(
      Po,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 140,
        columnNumber: 15,
      },
      void 0,
    ),
    Leave: s.jsxDEV(
      wo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 141,
        columnNumber: 10,
      },
      void 0,
    ),
    Payroll: s.jsxDEV(
      Eo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 142,
        columnNumber: 12,
      },
      void 0,
    ),
    Recruitment: s.jsxDEV(
      So,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 143,
        columnNumber: 16,
      },
      void 0,
    ),
    Performance: s.jsxDEV(
      Ro,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 144,
        columnNumber: 16,
      },
      void 0,
    ),
    Projects: s.jsxDEV(
      Do,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 145,
        columnNumber: 13,
      },
      void 0,
    ),
    Documents: s.jsxDEV(
      Mo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 146,
        columnNumber: 14,
      },
      void 0,
    ),
    Reports: s.jsxDEV(
      Uo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 147,
        columnNumber: 12,
      },
      void 0,
    ),
    Analytics: s.jsxDEV(
      To,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 148,
        columnNumber: 14,
      },
      void 0,
    ),
    Settings: s.jsxDEV(
      _o,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 149,
        columnNumber: 13,
      },
      void 0,
    ),
    "My Profile": s.jsxDEV(
      Ao,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 150,
        columnNumber: 17,
      },
      void 0,
    ),
    "Notice Board": s.jsxDEV(
      jo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 151,
        columnNumber: 19,
      },
      void 0,
    ),
    Helpdesk: s.jsxDEV(
      Ho,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 152,
        columnNumber: 13,
      },
      void 0,
    ),
    "Leave Approvals": s.jsxDEV(
      Io,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 153,
        columnNumber: 22,
      },
      void 0,
    ),
    "Org Chart": s.jsxDEV(
      Vo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 154,
        columnNumber: 16,
      },
      void 0,
    ),
    Offboarding: s.jsxDEV(
      Oo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 155,
        columnNumber: 16,
      },
      void 0,
    ),
    "Transfer Tickets": s.jsxDEV(
      Lo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 156,
        columnNumber: 23,
      },
      void 0,
    ),
    "My Transfer Status": s.jsxDEV(
      $o,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 157,
        columnNumber: 25,
      },
      void 0,
    ),
    "Transfer Ticket Detail": s.jsxDEV(
      Yo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 158,
        columnNumber: 29,
      },
      void 0,
    ),
    "Team Task Calendar": s.jsxDEV(
      Bo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 159,
        columnNumber: 25,
      },
      void 0,
    ),
    "My Tasks": s.jsxDEV(
      Fo,
      {},
      void 0,
      !1,
      {
        fileName:
          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
        lineNumber: 160,
        columnNumber: 15,
      },
      void 0,
    ),
  };
function Ko() {
  return s.jsxDEV(
    Gr,
    {
      children: [
        s.jsxDEV(
          fe,
          {
            path: "/login",
            element: s.jsxDEV(
              yo,
              {},
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                lineNumber: 168,
                columnNumber: 37,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 168,
            columnNumber: 7,
          },
          this,
        ),
        s.jsxDEV(
          fe,
          {
            element: s.jsxDEV(
              Co,
              {},
              void 0,
              !1,
              {
                fileName:
                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                lineNumber: 169,
                columnNumber: 23,
              },
              this,
            ),
            children: [
              s.jsxDEV(
                fe,
                {
                  path: "/change-password",
                  element: s.jsxDEV(
                    bo,
                    { redirectTo: "/" },
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                      lineNumber: 173,
                      columnNumber: 20,
                    },
                    this,
                  ),
                },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                  lineNumber: 171,
                  columnNumber: 9,
                },
                this,
              ),
              s.jsxDEV(
                fe,
                {
                  element: s.jsxDEV(
                    fo,
                    {},
                    void 0,
                    !1,
                    {
                      fileName:
                        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                      lineNumber: 175,
                      columnNumber: 25,
                    },
                    this,
                  ),
                  children: [
                    Object.entries(de).map(([e, t]) =>
                      s.jsxDEV(
                        fe,
                        {
                          path: t,
                          element: s.jsxDEV(
                            c.Suspense,
                            {
                              fallback: s.jsxDEV(
                                Ra,
                                {},
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                                  lineNumber: 181,
                                  columnNumber: 37,
                                },
                                this,
                              ),
                              children: s.jsxDEV(
                                qo,
                                { page: e, children: Jo[e] },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                                  lineNumber: 182,
                                  columnNumber: 19,
                                },
                                this,
                              ),
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                              lineNumber: 181,
                              columnNumber: 17,
                            },
                            this,
                          ),
                        },
                        e,
                        !1,
                        {
                          fileName:
                            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                          lineNumber: 177,
                          columnNumber: 13,
                        },
                        this,
                      ),
                    ),
                    s.jsxDEV(
                      fe,
                      {
                        path: "/employee-profile/:id",
                        element: s.jsxDEV(
                          c.Suspense,
                          {
                            fallback: s.jsxDEV(
                              Ra,
                              {},
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                                lineNumber: 190,
                                columnNumber: 35,
                              },
                              this,
                            ),
                            children: s.jsxDEV(
                              Go,
                              {},
                              void 0,
                              !1,
                              {
                                fileName:
                                  "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                                lineNumber: 191,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                            lineNumber: 190,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                        lineNumber: 187,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    s.jsxDEV(
                      fe,
                      {
                        path: "*",
                        element: s.jsxDEV(
                          vo,
                          {},
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                            lineNumber: 195,
                            columnNumber: 36,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                        lineNumber: 195,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                  lineNumber: 175,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName:
              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
            lineNumber: 169,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName:
        "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
      lineNumber: 167,
      columnNumber: 5,
    },
    this,
  );
}
function qo({ page: e, children: t }) {
  const { canVisitPage: a } = ne();
  return a(e)
    ? s.jsxDEV(
        s.Fragment,
        { children: t },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
          lineNumber: 205,
          columnNumber: 34,
        },
        this,
      )
    : s.jsxDEV(
        "section",
        {
          className: "card",
          style: { maxWidth: 560, margin: "48px auto" },
          children: s.jsxDEV(
            ur,
            {
              icon: "alertTriangle",
              title: "This page is outside your workspace",
              sub: `${e} is not part of your role's portal. Head back to your dashboard, or sign in with a different demo account to explore it.`,
              action: s.jsxDEV(
                Ma,
                {
                  className: "btn btn-primary",
                  to: "/",
                  children: "Back to Dashboard",
                },
                void 0,
                !1,
                {
                  fileName:
                    "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
                  lineNumber: 214,
                  columnNumber: 11,
                },
                this,
              ),
            },
            void 0,
            !1,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
              lineNumber: 209,
              columnNumber: 7,
            },
            this,
          ),
        },
        void 0,
        !1,
        {
          fileName:
            "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/routes/index.tsx",
          lineNumber: 208,
          columnNumber: 5,
        },
        this,
      );
}
function zo() {
  return s.jsxDEV(
    Ji,
    {
      children: s.jsxDEV(
        zr,
        {
          children: s.jsxDEV(
            Yi,
            {
              children: [
                s.jsxDEV(
                  Jr,
                  {
                    children: s.jsxDEV(
                      Fi,
                      {
                        children: s.jsxDEV(
                          Ko,
                          {},
                          void 0,
                          !1,
                          {
                            fileName:
                              "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
                            lineNumber: 27,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
                        lineNumber: 26,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
                    lineNumber: 25,
                    columnNumber: 11,
                  },
                  this,
                ),
                s.jsxDEV(
                  Wr,
                  {},
                  void 0,
                  !1,
                  {
                    fileName:
                      "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
                    lineNumber: 30,
                    columnNumber: 11,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName:
                "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
              lineNumber: 24,
              columnNumber: 9,
            },
            this,
          ),
        },
        void 0,
        !1,
        {
          fileName: "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
          lineNumber: 23,
          columnNumber: 7,
        },
        this,
      ),
    },
    void 0,
    !1,
    {
      fileName: "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/App.tsx",
      lineNumber: 22,
      columnNumber: 5,
    },
    this,
  );
}
const hr = document.getElementById("root");
if (!hr) throw new Error("Root element #root was not found in index.html");
Ta(hr).render(
  s.jsxDEV(
    c.StrictMode,
    {
      children: s.jsxDEV(
        zo,
        {},
        void 0,
        !1,
        {
          fileName: "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/main.tsx",
          lineNumber: 17,
          columnNumber: 5,
        },
        void 0,
      ),
    },
    void 0,
    !1,
    {
      fileName: "C:/Users/Utkarsh/Cyethack-HRM_Portal/client/src/main.tsx",
      lineNumber: 16,
      columnNumber: 3,
    },
    void 0,
  ),
);
export {
  oe as $,
  Dl as A,
  ac as B,
  ec as C,
  Zl as D,
  Kl as E,
  Xo as F,
  rc as G,
  el as H,
  I,
  me as J,
  At as K,
  Ul as L,
  dr as M,
  Rl as N,
  zl as O,
  de as P,
  ze as Q,
  $a as R,
  ys as S,
  Ql as T,
  sl as U,
  ur as V,
  tl as W,
  al as X,
  pl as Y,
  K as Z,
  ul as _,
  ne as a,
  J as a$,
  it as a0,
  Se as a1,
  sn as a2,
  ol as a3,
  Wl as a4,
  Nl as a5,
  Cl as a6,
  kl as a7,
  to as a8,
  ll as a9,
  cn as aA,
  Vl as aB,
  Xl as aC,
  ot as aD,
  Yl as aE,
  Bl as aF,
  Fl as aG,
  Gl as aH,
  ka as aI,
  Ca as aJ,
  $l as aK,
  Ll as aL,
  xl as aM,
  io as aN,
  sc as aO,
  fl as aP,
  Ki as aQ,
  nl as aR,
  Ut as aS,
  Ia as aT,
  es as aU,
  Qo as aV,
  Me as aW,
  il as aX,
  x as aY,
  $t as aZ,
  hs as a_,
  at as aa,
  Ba as ab,
  gl as ac,
  Ie as ad,
  fs as ae,
  on as af,
  rl as ag,
  bs as ah,
  vl as ai,
  xs as aj,
  _l as ak,
  vn as al,
  Tl as am,
  Ml as an,
  bl as ao,
  yl as ap,
  dl as aq,
  vs as ar,
  jt as as,
  gs as at,
  Wi as au,
  _t as av,
  un as aw,
  mn as ax,
  Il as ay,
  Ol as az,
  Oe as b,
  Ke as c,
  Ne as d,
  Vt as e,
  tc as f,
  hl as g,
  Hl as h,
  cl as i,
  s as j,
  Jl as k,
  ml as l,
  Al as m,
  $e as n,
  ql as o,
  El as p,
  wl as q,
  nn as r,
  jl as s,
  ie as t,
  Lt as u,
  Sl as v,
  Ha as w,
  G as x,
  Xi as y,
  Pl as z,
};
