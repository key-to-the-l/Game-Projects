"""Mesh the exposed faces of a union of orthogonal boxes. At junctions, there is
one continuous plaster skin; skirting is the narrow band outside the plaster."""
import numpy as np

def skin(model, boxes, color, material, subtract=()):
    def corners(b):
        p,d=np.asarray(b[0]),np.asarray(b[1])
        return np.round(p-d*.5,5),np.round(p+d*.5,5)
    keep=[corners(b) for b in boxes];cut=[corners(b) for b in subtract]
    axes=[sorted({p[k] for b in keep+cut for p in b}) for k in range(3)]
    grid=np.zeros(tuple(len(a)-1 for a in axes),bool)
    for group,state in [(keep,True),(cut,False)]:
        for a,b in group:grid[tuple(slice(axes[k].index(a[k]),axes[k].index(b[k])) for k in range(3))]=state
    for k in range(3):
        u,v=(k+1)%3,(k+2)%3
        cells=grid.transpose(k,u,v)
        blank=np.zeros(cells.shape[1:],bool)
        for j,val in enumerate(axes[k]):
            left=cells[j-1] if j else blank;right=cells[j] if j<len(cells) else blank
            for mask,sign in [(left & ~right,1),(right & ~left,-1)]:
                while mask.any():
                    a,b=np.argwhere(mask)[0];c,e=a+1,b+1
                    while e<mask.shape[1] and mask[a,e]:e+=1
                    while c<mask.shape[0] and mask[c,b:e].all():c+=1
                    mask[a:c,b:e]=False;verts=[]
                    for i,l in [(a,b),(c,b),(c,e),(a,e)]:
                        p=[0.,0.,0.];p[k]=val;p[u]=axes[u][i];p[v]=axes[v][l];verts.append(p)
                    model.mesh(verts,[(0,1,2),(0,2,3)] if sign==1 else [(2,1,0),(3,2,0)],color,material)
