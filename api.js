/*
 * api.js — ตัวกลาง (wrapper) แทน google.script.run สำหรับ Static Frontend บน GitHub Pages
 *
 * หน้าเว็บเรียก google.script.run.withSuccessHandler(fn).withFailureHandler(fn).<ชื่อฟังก์ชัน>(...args) ได้เหมือนเดิมทุกประการ
 * แต่ข้างในจะยิง fetch() แบบ POST ไปที่ Google Apps Script Web App เป็น JSON ({ action, args }) แทนการใช้ iframe
 *
 * ข้อกำหนดสำคัญ (กันปัญหาล็อกอินบัญชี Google ซ้อนกัน):
 *  - Content-Type เป็น text/plain เพื่อให้เป็น "simple request" (ไม่ต้อง CORS preflight ซึ่ง Apps Script ไม่รองรับ)
 *  - redirect: 'follow' (Apps Script ตอบ 302 ไปยัง script.googleusercontent.com)
 *  - ไม่ตั้งค่า credentials ใด ๆ (ไม่ส่งคุกกี้บัญชี Google ข้ามโดเมน) เพื่อกันปัญหาล็อกอินหลายบัญชีซ้อนกัน
 */
(function (global) {
  'use strict';

  var CONFIG = {
    url: 'https://script.google.com/macros/s/AKfycbzgIowI_ispd6ZIPtL1uH8Qn_vL1WOyL-XcNSOW5J1-0f85yaopFjKjeZRlan4feF25/exec'
  };

  // เรียก JSON API: คืน Promise ของ data (ข้อผิดพลาดของเครือข่าย/เซิร์ฟเวอร์ถูก reject)
  function callApi(action, args) {
    return fetch(CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ action: action, args: args || [] })
    }).then(function (res) {
      if (!res.ok) throw new Error('เซิร์ฟเวอร์ตอบกลับผิดปกติ (HTTP ' + res.status + ')');
      return res.text();
    }).then(function (text) {
      var json;
      try { json = JSON.parse(text); } catch (e) { throw new Error('การตอบกลับจากเซิร์ฟเวอร์ไม่ถูกต้อง'); }
      if (!json || json.ok !== true) throw new Error((json && json.error) || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์');
      return json.data;
    });
  }

  function defaultFailure(err) {
    var msg = err && err.message ? err.message : String(err);
    if (global.console && console.error) console.error('API error:', err);
    if (typeof global.alert === 'function') global.alert('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ: ' + msg);
  }

  // สร้างตัวเรียกแบบเดียวกับ google.script.run (chain withSuccessHandler / withFailureHandler แล้วเรียกฟังก์ชันตามชื่อ)
  function makeRunner(onSuccess, onFailure) {
    return new Proxy({}, {
      get: function (_target, prop) {
        if (typeof prop !== 'string') return undefined;
        if (prop === 'withSuccessHandler') return function (fn) { return makeRunner(fn, onFailure); };
        if (prop === 'withFailureHandler') return function (fn) { return makeRunner(onSuccess, fn); };
        if (prop === 'withUserObject') return function () { return makeRunner(onSuccess, onFailure); };
        return function () {
          var args = Array.prototype.slice.call(arguments);
          // ใช้ then(สำเร็จ, ล้มเหลว) สองพารามิเตอร์: ข้อผิดพลาดใน success handler จะไม่ถูกนับเป็นความล้มเหลวของ API
          callApi(prop, args).then(function (data) {
            if (typeof onSuccess === 'function') {
              try { onSuccess(data); } catch (e) { if (global.console && console.error) console.error(e); }
            }
          }, function (err) {
            if (typeof onFailure === 'function') onFailure(err); else defaultFailure(err);
          });
        };
      }
    });
  }

  // แทน google.script.url.getLocation: อ่านพารามิเตอร์จากลิงก์ (รองรับชื่อเรียกอื่นที่ลิงก์ LINE อาจใช้: page = tab, id = reqId)
  function getLocation(cb) {
    var loc = global.location || { search: '', hash: '' };
    var params = {};
    var sp = new URLSearchParams(loc.search || '');
    sp.forEach(function (v, k) { params[k] = v; });
    if (params.page && !params.tab) params.tab = params.page;
    if (params.id && !params.reqId) params.reqId = params.id;
    var multi = {};
    Object.keys(params).forEach(function (k) { multi[k] = [params[k]]; });
    cb({ parameter: params, parameters: multi, hash: (loc.hash || '').replace(/^#/, ''), pathInfo: '' });
  }

  global.google = global.google || {};
  global.google.script = global.google.script || {};
  global.google.script.run = makeRunner(null, null);
  global.google.script.url = { getLocation: getLocation };
  global.APPROVE_API = { callApi: callApi, config: CONFIG };
})(typeof window !== 'undefined' ? window : this);
