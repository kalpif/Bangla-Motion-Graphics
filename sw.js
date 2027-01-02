/* বাংলা মোশন service worker v62:
   - পেজ (HTML) network-first: নতুন সংস্করণ সাথে সাথে আসে, নেট না থাকলে ক্যাশ।
   - আইকন/manifest cache-first।
   - পুরনো সংস্করণ থেকে আপগ্রেড হলে খোলা পেজ নিজে নতুন করে খোলে,
     যাতে ফোনে পুরনো ক্যাশ আটকে না থাকে। */
var CACHE='bangla-motion-v62';
var CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(CORE.map(function(u){
      return c.add(new Request(u,{cache:'reload'})).catch(function(){});
    }));
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    var old=keys.filter(function(k){return k!==CACHE});
    return Promise.all(old.map(function(k){return caches.delete(k)}))
      .then(function(){return old.length>0});
  }).then(function(upgraded){
    return self.clients.claim().then(function(){
      if(!upgraded)return;
      return self.clients.matchAll({type:'window'}).then(function(list){
        return Promise.all(list.map(function(cl){
          try{return cl.navigate(cl.url)}catch(err){return null}
        }));
      });
    });
  }));
});
self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET')return;
  var url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  var isPage=req.mode==='navigate'||/\.html$/.test(url.pathname)||url.pathname.endsWith('/');
  if(isPage){
    /* network-first, 4 সেকেন্ডে না এলে ক্যাশ থেকে খোলে, পেছনে ক্যাশ হালনাগাদ হয় */
    e.respondWith(new Promise(function(resolve){
      var done=false;
      var timer=setTimeout(function(){
        caches.match(req,{ignoreSearch:true}).then(function(hit){
          if(hit&&!done){done=true;resolve(hit)}
        });
      },4000);
      fetch(req).then(function(res){
        clearTimeout(timer);
        if(res&&res.ok){
          var copy=res.clone();
          caches.open(CACHE).then(function(c){c.put('./index.html',copy)});
        }
        if(!done){done=true;resolve(res)}
      }).catch(function(){
        clearTimeout(timer);
        caches.match(req,{ignoreSearch:true}).then(function(hit){
          if(!done){done=true;resolve(hit||Response.error())}
        });
      });
    }));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(hit){
    var net=fetch(req).then(function(res){
      if(res&&res.ok){var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy)})}
      return res;
    }).catch(function(){return hit});
    return hit||net;
  }));
});
